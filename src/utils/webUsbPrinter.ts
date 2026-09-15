/**
 * WebUSB & WebSerial Direct ESC/POS Thermal Printing Service
 * Zero-Overhead, Pure Browser Direct USB/Serial Printing for 58mm Thermal Printers.
 * Eliminates all browser print preview popups and background python processes.
 */

export interface KOTPayload {
    type: 'KOT';
    orderNumber: string;
    outletName: string;
    pickupSlot: string;
    items: {
        name: string;
        quantity: number;
        notes?: string;
    }[];
    instructions?: string;
    createdAt?: string;
    orderType?: string;
}

export interface POTPayload {
    type: 'POT';
    orderNumber: string;
    outletName: string;
    orderType: string;
    pickupSlot: string;
    pickupToken: string;
    isCod: boolean;
    total: number;
    itemCount: number;
    items: {
        name: string;
        quantity: number;
    }[];
    timestamp?: string;
}

// ESC/POS Command Constants for 58mm Thermal Printers (32 columns)
const ESC = 0x1B;
const GS = 0x1D;

class WebUsbPrinterService {
    private usbDevice: USBDevice | null = null;
    private serialPort: any = null;
    private endpointOutNumber: number | null = null;
    private interfaceNumber: number | null = null;
    private isConnected: boolean = false;
    private connectionType: 'usb' | 'serial' | null = null;

    constructor() {
        // Auto-reconnect listeners if supported
        if (typeof navigator !== 'undefined' && 'usb' in navigator) {
            navigator.usb.addEventListener('disconnect', (event: any) => {
                if (this.usbDevice && event.device === this.usbDevice) {
                    this.disconnect();
                }
            });
        }
    }

    public getStatus(): { isConnected: boolean; connectionType: string | null; deviceName: string } {
        const deviceName = this.usbDevice 
            ? (this.usbDevice.productName || `USB Vendor ${this.usbDevice.vendorId}`) 
            : this.serialPort 
            ? "Serial COM Printer" 
            : "No Printer Connected";
        return {
            isConnected: this.isConnected,
            connectionType: this.connectionType,
            deviceName
        };
    }

    /**
     * Request user to pick and authorize a USB or Serial Thermal Printer.
     */
    public async requestDevice(): Promise<boolean> {
        // Try WebUSB first
        if ('usb' in navigator) {
            try {
                // Request any USB device or standard class 7 printer
                const device = await navigator.usb.requestDevice({ filters: [] });
                if (device) {
                    const ok = await this.connectUsbDevice(device);
                    if (ok) return true;
                }
            } catch (err: any) {
                console.warn("WebUSB request cancelled or failed, trying WebSerial fallback...", err.message);
            }
        }

        // Try WebSerial fallback
        if ('serial' in navigator) {
            try {
                const port = await (navigator as any).serial.requestPort();
                if (port) {
                    const ok = await this.connectSerialPort(port);
                    if (ok) return true;
                }
            } catch (err: any) {
                console.warn("WebSerial request cancelled or failed:", err.message);
            }
        }

        return false;
    }

    /**
     * Auto-connect to previously granted USB/Serial printer without prompting.
     */
    public async autoConnect(): Promise<boolean> {
        if ('usb' in navigator) {
            try {
                const devices = await navigator.usb.getDevices();
                if (devices.length > 0) {
                    for (const dev of devices) {
                        const ok = await this.connectUsbDevice(dev);
                        if (ok) return true;
                    }
                }
            } catch (e) {
                console.warn("WebUSB autoConnect failed:", e);
            }
        }

        if ('serial' in navigator) {
            try {
                const ports = await (navigator as any).serial.getPorts();
                if (ports.length > 0) {
                    for (const port of ports) {
                        const ok = await this.connectSerialPort(port);
                        if (ok) return true;
                    }
                }
            } catch (e) {
                console.warn("WebSerial autoConnect failed:", e);
            }
        }

        return false;
    }

    private async connectUsbDevice(device: USBDevice): Promise<boolean> {
        try {
            await device.open();
            if (device.configuration === null) {
                await device.selectConfiguration(1);
            }

            // Find interface and bulk OUT endpoint
            let targetInterfaceNumber: number | null = null;
            let targetEndpointNumber: number | null = null;

            for (const iface of device.configuration?.interfaces || []) {
                for (const alt of iface.alternates) {
                    // Class 7 is Printer, or check for bulk OUT endpoint
                    for (const endpoint of alt.endpoints) {
                        if (endpoint.direction === 'out' && endpoint.type === 'bulk') {
                            targetInterfaceNumber = iface.interfaceNumber;
                            targetEndpointNumber = endpoint.endpointNumber;
                            break;
                        }
                    }
                    if (targetEndpointNumber !== null) break;
                }
                if (targetEndpointNumber !== null) break;
            }

            if (targetInterfaceNumber === null || targetEndpointNumber === null) {
                console.error("No Bulk OUT endpoint found on USB device");
                return false;
            }

            await device.claimInterface(targetInterfaceNumber);
            this.usbDevice = device;
            this.interfaceNumber = targetInterfaceNumber;
            this.endpointOutNumber = targetEndpointNumber;
            this.isConnected = true;
            this.connectionType = 'usb';
            console.log(`Connected to WebUSB Printer: ${device.productName || 'USB Printer'}`);
            return true;
        } catch (err: any) {
            console.error("Failed to connect WebUSB printer:", err);
            return false;
        }
    }

    private async connectSerialPort(port: any): Promise<boolean> {
        try {
            await port.open({ baudRate: 9600, dataBits: 8, stopBits: 1, parity: 'none' });
            this.serialPort = port;
            this.isConnected = true;
            this.connectionType = 'serial';
            console.log("Connected to WebSerial Printer");
            return true;
        } catch (err: any) {
            console.error("Failed to connect WebSerial printer:", err);
            return false;
        }
    }

    public async disconnect() {
        if (this.usbDevice && this.interfaceNumber !== null) {
            try {
                await this.usbDevice.releaseInterface(this.interfaceNumber);
                await this.usbDevice.close();
            } catch (e) {}
        }
        if (this.serialPort) {
            try {
                await this.serialPort.close();
            } catch (e) {}
        }
        this.usbDevice = null;
        this.serialPort = null;
        this.interfaceNumber = null;
        this.endpointOutNumber = null;
        this.isConnected = false;
        this.connectionType = null;
    }

    /**
     * Send raw ESC/POS binary buffer directly to printer.
     */
    public async sendRaw(buffer: Uint8Array): Promise<boolean> {
        if (!this.isConnected) {
            // Attempt auto-connect first
            const autoConnected = await this.autoConnect();
            if (!autoConnected) {
                console.warn("Printer not connected. Please connect printer first.");
                return false;
            }
        }

        try {
            if (this.connectionType === 'usb' && this.usbDevice && this.endpointOutNumber !== null) {
                await this.usbDevice.transferOut(this.endpointOutNumber, buffer);
                return true;
            } else if (this.connectionType === 'serial' && this.serialPort && this.serialPort.writable) {
                const writer = this.serialPort.writable.getWriter();
                await writer.write(buffer);
                writer.releaseLock();
                return true;
            }
        } catch (err: any) {
            console.error("Failed to send binary buffer to thermal printer:", err);
            this.isConnected = false;
        }
        return false;
    }

    // --- ESC/POS COMMAND GENERATORS FOR 58mm THERMAL ROLLS (32 CHARACTERS WIDE) ---

    private createEscPosBuilder() {
        const bytes: number[] = [];

        const addText = (text: string) => {
            for (let i = 0; i < text.length; i++) {
                bytes.push(text.charCodeAt(i));
            }
        };

        const addLine = (text: string = '') => {
            addText(text + '\n');
        };

        return {
            init: () => { bytes.push(ESC, 0x40); return builder; }, // ESC @
            alignCenter: () => { bytes.push(ESC, 0x61, 1); return builder; }, // ESC a 1
            alignLeft: () => { bytes.push(ESC, 0x61, 0); return builder; }, // ESC a 0
            alignRight: () => { bytes.push(ESC, 0x61, 2); return builder; }, // ESC a 2
            setBold: (on: boolean) => { bytes.push(ESC, 0x45, on ? 1 : 0); return builder; }, // ESC E n
            setTextSize: (width: number, height: number) => {
                // GS ! (width-1)*16 + (height-1)
                const n = ((width - 1) << 4) | (height - 1);
                bytes.push(GS, 0x21, n);
                return builder;
            },
            resetTextSize: () => { bytes.push(GS, 0x21, 0); return builder; },
            text: (str: string) => { addText(str); return builder; },
            line: (str: string = '') => { addLine(str); return builder; },
            divider: (char: string = '-') => { addLine(char.repeat(32)); return builder; },
            doubleDivider: () => { addLine('='.repeat(32)); return builder; },
            twoColumn: (left: string, right: string) => {
                const space = 32 - left.length - right.length;
                if (space > 0) {
                    addLine(left + ' '.repeat(space) + right);
                } else {
                    addLine(left + ' ' + right);
                }
                return builder;
            },
            feed: (lines: number = 3) => { bytes.push(ESC, 0x64, lines); return builder; }, // ESC d n
            cut: () => { bytes.push(GS, 0x56, 66, 0); return builder; }, // GS V 66 0
            getBuffer: () => new Uint8Array(bytes)
        };
        const builder = {
            init: () => { bytes.push(ESC, 0x40); return builder; },
            alignCenter: () => { bytes.push(ESC, 0x61, 1); return builder; },
            alignLeft: () => { bytes.push(ESC, 0x61, 0); return builder; },
            alignRight: () => { bytes.push(ESC, 0x61, 2); return builder; },
            setBold: (on: boolean) => { bytes.push(ESC, 0x45, on ? 1 : 0); return builder; },
            setTextSize: (width: number, height: number) => {
                const n = ((width - 1) << 4) | (height - 1);
                bytes.push(GS, 0x21, n);
                return builder;
            },
            resetTextSize: () => { bytes.push(GS, 0x21, 0); return builder; },
            text: (str: string) => { addText(str); return builder; },
            line: (str: string = '') => { addLine(str); return builder; },
            divider: (char: string = '-') => { addLine(char.repeat(32)); return builder; },
            doubleDivider: () => { addLine('='.repeat(32)); return builder; },
            twoColumn: (left: string, right: string) => {
                const space = 32 - left.length - right.length;
                if (space > 0) {
                    addLine(left + ' '.repeat(space) + right);
                } else {
                    addLine(left + ' ' + right);
                }
                return builder;
            },
            feed: (lines: number = 3) => { bytes.push(ESC, 0x64, lines); return builder; },
            cut: () => { bytes.push(GS, 0x56, 66, 0); return builder; },
            getBuffer: () => new Uint8Array(bytes)
        };
        return builder;
    }

    public async printKOT(data: KOTPayload): Promise<boolean> {
        const b = this.createEscPosBuilder();

        b.init()
         .alignCenter()
         .setBold(true)
         .line("KITCHEN ORDER TICKET")
         .line("--------------------------------")
         .setTextSize(2, 2)
         .line(`#${data.orderNumber}`)
         .resetTextSize()
         .setBold(true)
         .line(`>> ${data.orderType || 'TAKEAWAY'} <<`)
         .line(data.outletName)
         .divider('=')
         .setBold(true)
         .line(`PICKUP: ${data.pickupSlot || 'ASAP'}`)
         .doubleDivider();

        if (data.instructions) {
            b.alignLeft()
             .setBold(true)
             .line(`NOTE: ${data.instructions}`)
             .divider();
        }

        b.alignLeft()
         .setBold(true)
         .twoColumn("QTY ITEM", "")
         .divider();

        data.items.forEach(item => {
            b.setBold(true)
             .line(`${item.quantity}x  ${item.name.toUpperCase()}`);
            if (item.notes) {
                b.setBold(false)
                 .line(`    * ${item.notes}`);
            }
        });

        b.doubleDivider()
         .alignCenter()
         .setBold(false)
         .line(`Total Items: ${data.items.length}`)
         .line(`Printed: ${new Date().toLocaleTimeString()}`)
         .line("Zordr Direct Web POS")
         .feed(3)
         .cut();

        return await this.sendRaw(b.getBuffer());
    }

    public async printPOT(data: POTPayload): Promise<boolean> {
        const b = this.createEscPosBuilder();

        b.init()
         .alignCenter()
         .setBold(true)
         .line("CUSTOMER PICKUP TICKET")
         .line("--------------------------------")
         .setTextSize(2, 2)
         .line(`#${data.orderNumber}`)
         .resetTextSize()
         .setBold(true)
         .line(`>> ${data.orderType || 'TAKEAWAY'} <<`)
         .line(data.outletName)
         .divider('=')
         .line(`SLOT: ${data.pickupSlot || 'ASAP'}`)
         .doubleDivider()
         .alignLeft();

        data.items.forEach(item => {
            b.setBold(true)
             .line(`${item.quantity}x  ${item.name}`);
        });

        b.doubleDivider()
         .alignLeft()
         .twoColumn("TOTAL AMOUNT:", `Rs. ${data.total}`)
         .alignCenter()
         .setBold(true)
         .line(data.isCod ? "[ CASH TO COLLECT ]" : "[ PAID ONLINE ]")
         .divider()
         .line(`Printed: ${new Date().toLocaleTimeString()}`)
         .line("Thank you for ordering!")
         .feed(3)
         .cut();

        return await this.sendRaw(b.getBuffer());
    }
}

export const WebUsbPrinter = new WebUsbPrinterService();
