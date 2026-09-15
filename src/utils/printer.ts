import QRCode from 'qrcode';
import { WebUsbPrinter } from './webUsbPrinter';

const format12Hour = (time24: string): string => {
    if (!time24 || !time24.includes(':')) return time24;
    const [hStr, mStr] = time24.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (isNaN(h) || isNaN(m)) return time24;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hours = h % 12 || 12;
    return `${hours}:${m.toString().padStart(2, '0')} ${ampm}`;
};

const formatPickupSlot = (slot: string | undefined): string => {
    if (!slot) return 'ASAP';
    if (slot.toLowerCase() === 'asap' || slot.toLowerCase() === 'now') return slot.toUpperCase();
    if (!slot.includes('-')) return format12Hour(slot);
    const [start, end] = slot.split('-');
    return `${format12Hour(start.trim())} - ${format12Hour(end.trim())}`;
};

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
    printedAt?: string;
    orderType?: string;
    outletAddress?: string;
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

export const PrinterService = {
    /**
     * WebUSB / WebSerial Direct Binary Printing with IFrame Fallback.
     */
    print: (content: string, onSuccess?: () => void) => {
        // Create hidden iframe in DOM
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.style.visibility = 'hidden';
        document.body.appendChild(iframe);

        const frameDoc = iframe.contentWindow?.document || iframe.contentDocument;
        if (!frameDoc) {
            console.error("Failed to access print iframe document");
            return;
        }

        frameDoc.open();
        frameDoc.write(`
            <!DOCTYPE html>
            <html>
                <head>
                    <title>Zordr Thermal Ticket</title>
                    <style>
                        @page {
                            margin: 0;
                            size: 58mm auto;
                        }
                        body {
                            font-family: 'Courier New', monospace;
                            width: 100%;
                            max-width: 58mm;
                            margin: 0;
                            padding: 4px 2px;
                            font-size: 13px;
                            color: #000;
                            box-sizing: border-box;
                        }
                        .header {
                            text-align: center;
                            border-bottom: 2px dashed #000;
                            padding-bottom: 6px;
                            margin-bottom: 8px;
                        }
                        .header h2 { margin: 0; font-size: 13px; font-weight: bold; letter-spacing: 1px; }
                        .order-num { font-size: 22px; font-weight: 900; margin: 4px 0; }
                        .slot {
                            font-size: 14px;
                            font-weight: 900;
                            text-align: center;
                            margin: 8px 0;
                            border-top: 2px solid #000;
                            border-bottom: 2px solid #000;
                            padding: 4px 0;
                        }
                        .items {
                            width: 100%;
                            border-collapse: collapse;
                            margin: 8px 0;
                        }
                        .items th, .items td {
                            text-align: left;
                            padding: 4px 0;
                            vertical-align: top;
                        }
                        .items .qty { width: 30px; font-weight: 900; font-size: 15px; }
                        .items .name { font-size: 15px; font-weight: 700; }
                        .footer {
                            text-align: center;
                            border-top: 1px dashed #000;
                            padding-top: 6px;
                            margin-top: 8px;
                            font-size: 10px;
                        }
                        .instructions {
                            background: #eee;
                            padding: 4px;
                            font-weight: bold;
                            margin: 4px 0;
                            font-size: 12px;
                        }
                        @media print {
                            @page { margin: 0; }
                            body { width: 100%; margin: 0; }
                        }
                    </style>
                </head>
                <body>
                    ${content}
                    <script>
                        window.onload = function() {
                            setTimeout(function() {
                                window.focus();
                                window.print();
                            }, 150);
                        };
                    </script>
                </body>
            </html>
        `);
        frameDoc.close();

        // Cleanup iframe after printing
        setTimeout(() => {
            if (iframe.parentNode) {
                iframe.parentNode.removeChild(iframe);
            }
            if (onSuccess) onSuccess();
        }, 1500);
    },

    formatKOT: (data: KOTPayload) => {
        const itemsHtml = data.items.map(item => `
            <tr>
                <td class="qty" style="width: 32px; font-weight: 900; font-size: 16px; border-bottom: 1px solid #ddd; padding: 6px 0;">${item.quantity}x</td>
                <td style="font-size: 15px; font-weight: 700; border-bottom: 1px solid #ddd; padding: 6px 0;">
                    ${item.name}
                    ${item.notes ? `<div style="font-size: 12px; font-weight: bold; margin-top: 2px;">NOTE: ${item.notes}</div>` : ''}
                </td>
            </tr>
        `).join('');

        const orderType = data.orderType || 'TAKEAWAY';

        return `
            <div class="header">
                <h2>KITCHEN ORDER TICKET</h2>
                <div class="order-num">#${data.orderNumber}</div>
                <div style="font-size: 14px; font-weight: 800; margin-top: 2px;">▶ ${orderType} ◀</div>
                <div style="font-size: 12px; font-weight: 600; margin-top: 2px;">${data.outletName}</div>
            </div>

            <div class="slot">
                PICKUP SLOT: ${formatPickupSlot(data.pickupSlot)}
            </div>

            ${data.instructions ? `
                <div class="instructions">
                    ⚠️ INSTRUCTIONS: ${data.instructions}
                </div>
            ` : ''}

            <table class="items">
                <thead>
                    <tr style="border-bottom: 2px solid #000;">
                        <th style="text-align: left; padding-bottom: 4px; font-weight: 900; font-size: 11px;">QTY</th>
                        <th style="text-align: left; padding-bottom: 4px; font-weight: 900; font-size: 11px;">ITEM</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>

            <div class="footer">
                <span style="font-weight: 800;">Items Included: ${data.items.length}</span>
                <br>Printed: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}
                <br>Zordr Web Kiosk POS
            </div>
        `;
    },

    formatPOT: (data: POTPayload) => {
        const itemsHtml = data.items.map(item => `
            <tr>
                <td class="qty" style="width: 25px; font-weight: bold; padding: 2px 0;">${item.quantity}x</td>
                <td style="padding: 2px 0; font-size: 13px;">${item.name}</td>
            </tr>
        `).join('');

        return `
            <div class="header">
                <h2>PICKUP TICKET</h2>
                <div class="order-num">#${data.orderNumber}</div>
                <div style="font-size: 13px; font-weight: 700; margin-top: 2px;">▶ ${data.orderType || 'Takeaway'}</div>
                <div style="font-size: 12px; font-weight: 600;">${data.outletName}</div>
            </div>

            <div class="slot">
                PICKUP SLOT: ${formatPickupSlot(data.pickupSlot)}
            </div>

            <div style="border-bottom: 1px dashed #000; padding-bottom: 3px; margin-bottom: 4px; font-weight: 800; font-size: 11px;">ORDER SUMMARY</div>
            <table class="items">
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>

            <div style="border-top: 2px solid #000; padding-top: 6px; margin-bottom: 8px;">
                <div style="display: flex; justify-content: space-between; font-weight: 900; font-size: 16px;">
                    <span>TOTAL:</span>
                    <span>Rs. ${data.total}</span>
                </div>
                <div style="text-align: center; font-size: 14px; font-weight: 900; margin-top: 6px; padding: 4px; border: 2px solid #000;">
                    ${data.isCod ? '⚠️ CASH TO COLLECT' : '✅ PAID ONLINE'}
                </div>
            </div>

            <div class="footer">
                <span style="font-weight: 800;">Items: ${data.itemCount}</span>
                <br>Printed: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}
                <br>Zordr Web Kiosk POS
            </div>
        `;
    },

    printKOT: async (data: KOTPayload, onSuccess?: () => void) => {
        // First attempt direct WebUSB / WebSerial printing (0 popups)
        const sentUsb = await WebUsbPrinter.printKOT(data);
        if (sentUsb) {
            if (onSuccess) onSuccess();
            return;
        }
        // Fallback to iframe browser print
        const html = PrinterService.formatKOT(data);
        PrinterService.print(html, onSuccess);
    },

    printPOT: async (data: POTPayload, onSuccess?: () => void) => {
        // First attempt direct WebUSB / WebSerial printing (0 popups)
        const sentUsb = await WebUsbPrinter.printPOT(data);
        if (sentUsb) {
            if (onSuccess) onSuccess();
            return;
        }
        // Fallback to iframe browser print
        const html = PrinterService.formatPOT(data);
        PrinterService.print(html, onSuccess);
    }
};

