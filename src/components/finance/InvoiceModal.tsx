import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Download, Printer, Building2, Phone, Mail, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface InvoiceItem {
    name: string;
    quantity: number;
    price: number;
}

interface InvoiceData {
    id: string;
    date: string;
    time: string;
    customerName?: string;
    items: InvoiceItem[];
    subtotal: number;
    tax: number;
    total: number;
    paymentMethod: string;
    status: string;
}

interface InvoiceModalProps {
    isOpen: boolean;
    onClose: () => void;
    invoiceData: InvoiceData | null;
}

export function InvoiceModal({ isOpen, onClose, invoiceData }: InvoiceModalProps) {
    if (!invoiceData) return null;

    const handlePrint = () => {
        window.print();
    };

    const handleDownloadPDF = () => {
        // Open print dialog - users can save as PDF from there
        window.print();
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto print:max-w-full print:shadow-none">
                <DialogHeader className="print:hidden">
                    <DialogTitle>Invoice Details</DialogTitle>
                </DialogHeader>

                <div id="invoice-content" className="bg-white p-8 rounded-lg">
                    {/* Invoice Header */}
                    <div className="flex justify-between items-start mb-8">
                        <div>
                            <h1 className="text-3xl font-bold text-primary mb-2">INVOICE</h1>
                            <p className="text-muted-foreground">Invoice #: {invoiceData.id}</p>
                            <p className="text-sm text-muted-foreground">
                                Date: {invoiceData.date} at {invoiceData.time}
                            </p>
                        </div>

                        <div className="text-right">
                            <div className="flex items-center gap-2 justify-end mb-2">
                                <Building2 className="h-5 w-5 text-primary" />
                                <h2 className="text-xl font-bold">Zordr</h2>
                            </div>
                            <p className="text-sm text-muted-foreground flex items-center gap-1 justify-end">
                                <MapPin className="h-3 w-3" />
                                KITSW Campus, Warangal
                            </p>
                            <p className="text-sm text-muted-foreground flex items-center gap-1 justify-end">
                                <Phone className="h-3 w-3" />
                                +91 98765 43210
                            </p>
                            <p className="text-sm text-muted-foreground flex items-center gap-1 justify-end">
                                <Mail className="h-3 w-3" />
                                support@zordr.com
                            </p>
                        </div>
                    </div>

                    <Separator className="my-6" />

                    {/* Customer Info */}
                    {invoiceData.customerName && (
                        <>
                            <div className="mb-6">
                                <h3 className="text-sm font-semibold text-muted-foreground mb-2">BILLED TO</h3>
                                <p className="font-medium">{invoiceData.customerName}</p>
                            </div>
                            <Separator className="my-6" />
                        </>
                    )}

                    {/* Order Items Table */}
                    <div className="mb-6">
                        <h3 className="text-sm font-semibold text-muted-foreground mb-4">ORDER DETAILS</h3>
                        <table className="w-full">
                            <thead className="border-b">
                                <tr className="text-left">
                                    <th className="pb-3 font-semibold text-sm">Item</th>
                                    <th className="pb-3 font-semibold text-sm text-center">Qty</th>
                                    <th className="pb-3 font-semibold text-sm text-right">Price</th>
                                    <th className="pb-3 font-semibold text-sm text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoiceData.items.map((item, index) => (
                                    <tr key={index} className="border-b">
                                        <td className="py-3">{item.name}</td>
                                        <td className="py-3 text-center">{item.quantity}</td>
                                        <td className="py-3 text-right">₹{item.price.toFixed(2)}</td>
                                        <td className="py-3 text-right font-medium">
                                            ₹{(item.quantity * item.price).toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Totals */}
                    <div className="flex justify-end mb-6">
                        <div className="w-64 space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Subtotal:</span>
                                <span className="font-medium">₹{invoiceData.subtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Tax (5%):</span>
                                <span className="font-medium">₹{invoiceData.tax.toFixed(2)}</span>
                            </div>
                            <Separator />
                            <div className="flex justify-between text-lg font-bold">
                                <span>Total:</span>
                                <span className="text-primary">₹{invoiceData.total.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    <Separator className="my-6" />

                    {/* Payment Info */}
                    <div className="flex justify-between items-center">
                        <div>
                            <p className="text-sm text-muted-foreground mb-1">Payment Method</p>
                            <Badge variant="outline" className="font-medium">
                                {invoiceData.paymentMethod}
                            </Badge>
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground mb-1">Status</p>
                            <Badge
                                variant={invoiceData.status === "Paid" ? "default" : "secondary"}
                                className={invoiceData.status === "Paid" ? "bg-green-500" : ""}
                            >
                                {invoiceData.status}
                            </Badge>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-12 pt-6 border-t text-center text-sm text-muted-foreground">
                        <p>Thank you for your business!</p>
                        <p className="mt-2">For any queries, please contact us at support@zordr.com</p>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 mt-4 print:hidden">
                    <Button onClick={handleDownloadPDF} className="flex-1" variant="default">
                        <Download className="h-4 w-4 mr-2" />
                        Download PDF
                    </Button>
                    <Button onClick={handlePrint} className="flex-1" variant="outline">
                        <Printer className="h-4 w-4 mr-2" />
                        Print
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
