import QRCode from 'qrcode';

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

interface KOTPayload {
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

interface POTPayload {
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
    print: (content: string, onSuccess?: () => void, existingWindow?: Window | null) => {
        // Use existing window if provided (for async flows like POT), otherwise open new
        const printWindow = existingWindow || window.open('', '_blank', 'width=400,height=600');
        
        if (!printWindow) {
            alert("Please allow popups to enable printing.");
            return;
        }

        // --- IMPORTANT: Clear the window content if it was pre-opened ---
        printWindow.document.open();
        
        printWindow.document.write(`
            <html>
                <head>
                    <title>Print Order</title>
                    <style>
                        body {
                            font-family: 'Courier New', monospace;
                            width: 300px; /* 3-inch roll equivalent approx */
                            margin: 0;
                            padding: 10px;
                            font-size: 14px;
                            color: #000;
                        }
                        .header {
                            text-align: center;
                            border-bottom: 2px dashed #000;
                            padding-bottom: 10px;
                            margin-bottom: 10px;
                        }
                        .header h2 { margin: 0; font-size: 18px; }
                        .header p { margin: 2px 0; font-size: 12px; }
                        .slot {
                            font-size: 18px;
                            font-weight: bold;
                            text-align: center;
                            margin: 10px 0;
                            border: 2px solid #000;
                            padding: 5px;
                        }
                        .items {
                            width: 100%;
                            border-collapse: collapse;
                            margin: 10px 0;
                        }
                        .items th, .items td {
                            text-align: left;
                            padding: 4px 0;
                            vertical-align: top;
                        }
                        .items .qty { width: 30px; font-weight: bold; }
                        .footer {
                            text-align: center;
                            border-top: 2px dashed #000;
                            padding-top: 10px;
                            margin-top: 10px;
                            font-size: 12px;
                        }
                        .qr-container {
                            display: flex;
                            justify-content: center;
                            margin: 10px 0;
                        }
                        .qr-container img {
                            width: 150px;
                            height: 150px;
                        }
                        .notes {
                            font-size: 12px;
                            font-style: italic;
                            margin-top: 2px;
                        }
                        .instructions {
                            background: #eee;
                            padding: 5px;
                            font-weight: bold;
                            margin: 5px 0;
                        }
                        @media print {
                            @page { margin: 0; }
                        }
                    </style>
                </head>
                <body>
                    ${content}
                    <script>
                        // Force a slight delay to ensure images/QR codes are rendered before dialog
                        window.onload = function() {
                           setTimeout(() => {
                               window.focus();
                               window.print();
                               // window.close(); // Keep open for preview as requested
                           }, 300);
                        }
                    </script>
                </body>
            </html>
        `);
        
        printWindow.document.close();
        if (onSuccess) onSuccess();
    },

    formatKOT: (data: KOTPayload) => {
        const itemsHtml = data.items.map(item => `
            <tr>
                <td class="qty" style="width: 40px; font-weight: 950; font-size: 18px; border-bottom: 2px solid #000; padding: 10px 0;">${item.quantity}x</td>
                <td style="font-size: 18px; font-weight: 700; border-bottom: 2px solid #000; padding: 10px 0;">
                    ${item.name}
                    ${item.notes ? `<div class="notes" style="font-size: 14px; font-weight: 950; color: #000; margin-top: 5px; border: 2px solid #000; padding: 4px; background: #fff;">NOTE: ${item.notes}</div>` : ''}
                </td>
            </tr>
        `).join('');

        const orderType = (data as any).orderType || data.orderType || 'TAKEAWAY';

        return `
            <div class="header" style="text-align: center; border-bottom: 2px dashed #000; padding-bottom: 8px; margin-bottom: 12px;">
                <h2 style="font-size: 14px; margin: 0; font-weight: 700; letter-spacing: 2px; color: #444;">KITCHEN ORDER TICKET</h2>
                <div style="font-size: 24px; font-weight: 950; margin: 6px 0; line-height: 1; color: #000;">#${data.orderNumber}</div>
                <div style="font-size: 18px; font-weight: 700; margin-top: 5px; text-transform: uppercase; color: #000;">▶ ${orderType}</div>
                <div style="font-size: 13px; font-weight: 600; margin-top: 5px; text-transform: uppercase;">${data.outletName}</div>
            </div>

            <div class="slot" style="border-top: 3px solid #000; border-bottom: 3px solid #000; padding: 8px 0; text-align: center; margin-bottom: 15px; font-weight: 950; font-size: 18px; color: #000; -webkit-print-color-adjust: exact;">
                PICKUP SLOT: ${formatPickupSlot(data.pickupSlot)}
            </div>

            ${data.instructions ? `
                <div class="instructions" style="background: #000; color: #fff; padding: 10px; font-weight: 950; margin: 10px 0; font-size: 18px; text-align: center;">
                    ⚠️ INSTRUCTIONS: ${data.instructions}
                </div>
            ` : ''}

            <table class="items" style="width: 100%; border-collapse: collapse; margin-bottom: 15px;">
                <thead>
                    <tr style="border-bottom: 3px solid #000;">
                        <th style="text-align: left; padding-bottom: 5px; font-weight: 950; font-size: 13px; letter-spacing: 1px;">QTY</th>
                        <th style="text-align: left; padding-bottom: 5px; font-weight: 950; font-size: 13px; letter-spacing: 1px;">ITEM</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>

            <div class="footer" style="text-align: center; font-size: 11px; color: #000; padding-top: 8px; border-top: 1px dashed #000; line-height: 1.4;">
                <span style="font-weight: 800;">Items Included: ${data.items.length}</span>
                <br>Printed: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}
                <br>System: Zordr POS Web Terminal
            </div>
        `;
    },

    formatPOT: async (data: POTPayload) => {
        let qrHtml = '';
        const qrData = data.pickupToken || data.orderNumber;

        /* --- QR Generation commented out as per manual completion request ---
        try {
            const qrDataUrl = await QRCode.toDataURL(qrData);
            qrHtml = `<div class="qr-container" style="margin: 0; padding: 0;"><img src="${qrDataUrl}" style="width: 140px; height: 140px;"/></div>`;
        } catch (e) {
            console.error("QR Generation failed", e);
            qrHtml = `<div class="qr-container">QR Error</div>`;
        }
        */

        const itemsHtml = data.items.map(item => `
            <tr>
                <td class="qty" style="width: 30px; font-weight: bold; padding: 2px 0;">${item.quantity}x</td>
                <td style="padding: 2px 0;">${item.name}</td>
            </tr>
        `).join('');

        return `
            <div class="header" style="text-align: center; border-bottom: 2px dashed #000; padding-bottom: 8px; margin-bottom: 12px;">
                <h2 style="font-size: 14px; margin: 0; font-weight: 700; letter-spacing: 2px; color: #444;">PICKUP TICKET</h2>
                <div style="font-size: 24px; font-weight: 950; margin: 6px 0; line-height: 1; color: #000;">#${data.orderNumber}</div>
                <div style="font-size: 18px; font-weight: 700; margin-top: 5px; text-transform: uppercase; color: #000;">▶ ${data.orderType || 'Takeaway'}</div>
                <div style="font-size: 13px; font-weight: 600; margin-top: 5px; text-transform: uppercase;">${data.outletName}</div>
            </div>

            <!-- 
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; margin-bottom: 8px;">
                ${qrHtml}
                <div style="font-size: 11px; margin-top: -8px; font-weight: 900; letter-spacing: 1px;">SCAN TO VERIFY</div>
            </div>
            -->

            <div class="slot" style="border-top: 3px solid #000; border-bottom: 3px solid #000; padding: 8px 0; text-align: center; margin-bottom: 15px; font-weight: 950; font-size: 18px; color: #000; -webkit-print-color-adjust: exact;">
                PICKUP SLOT: ${formatPickupSlot(data.pickupSlot)}
            </div>

            <div style="border-bottom: 1px dashed #000; padding-bottom: 4px; margin-bottom: 6px; font-weight: 700; font-size: 12px; letter-spacing: 1px;">ORDER SUMMARY</div>
            <table class="items" style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 15px;">
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>

            <div style="border-top: 2px solid #000; padding-top: 8px; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; font-weight: 950; font-size: 20px;">
                    <span>TOTAL:</span>
                    <span>₹${data.total}</span>
                </div>
                <div style="text-align: center; font-size: 16px; font-weight: 950; margin-top: 10px; padding: 8px; border: 2px solid #000; -webkit-print-color-adjust: exact;">
                    ${data.isCod ? '⚠️ CASH TO COLLECT' : '✅ PAID ONLINE'}
                </div>
            </div>

            <div class="footer" style="text-align: center; font-size: 10px; color: #000; padding-top: 8px; border-top: 1px dashed #000; line-height: 1.4;">
                <span style="font-weight: 800;">Items Included: ${data.itemCount}</span>
                <br>Printed: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}
                <br>System: Zordr POS Web Terminal
            </div>
        `;
    },

    printKOT: (data: KOTPayload, onSuccess?: () => void) => {
        const html = PrinterService.formatKOT(data);
        PrinterService.print(html, onSuccess);
    },

    printPOT: async (data: POTPayload, onSuccess?: () => void) => {
        // Open window SIMULTANEOUSLY with user click (to avoid popup blocking)
        const printWindow = window.open('', '_blank', 'width=400,height=600');
        
        if (printWindow) {
            printWindow.document.write('<html><body style="font-family: monospace; display: flex; align-items: center; justify-content: center; height: 100vh;">Generating Pickup Ticket...</body></html>');
        }

        const html = await PrinterService.formatPOT(data);
        PrinterService.print(html, onSuccess, printWindow);
    }
};
