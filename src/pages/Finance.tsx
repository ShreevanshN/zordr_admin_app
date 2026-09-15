
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    Download,
    TrendingUp,
    Wallet,
    IndianRupee,
    Info,
    Calendar,
    ArrowDownLeft,
    CheckCircle2,
    Clock,
    Banknote,
    Loader2,
    Settings,
    ShieldCheck,
    CreditCard,
    Save
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription,
    DialogFooter 
} from "@/components/ui/dialog";
import { usePartner } from "@/context/PartnerContext";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// Helper function to format currency with 2 decimal places
const formatCurrency = (value: number | string): string => {
    const numValue = typeof value === 'string' ? parseFloat(value.replace(/[^0-9.-]+/g, "")) : value;
    if (isNaN(numValue)) return "₹0.00";
    return `₹${numValue.toFixed(2)}`;
};

const Finance = () => {
    const { user } = usePartner();
    const [dateRange, setDateRange] = useState("30days");
    // --- FETCH STATS ---
    const { data: statsData } = useQuery({
        queryKey: ['partnerFinanceStats', user?.outletId, dateRange],
        queryFn: async () => {
            const params = new URLSearchParams(getDateParams());
            const res = await apiFetch(`/finance/partner/stats?${params.toString()}`);
            return res.data || {};
        },
        enabled: !!user?.outletId
    });

    const stats = statsData || {
        dailyRevenue: "0",
        pendingSettlement: "0",
        grossRevenue: "0",
        netRevenue: "0",
        zordrCommission: "0",
        commissionChange: "+0%",
        netRevenueChange: "+0%",
    };

    const [groupMode, setGroupMode] = useState<"day" | "week" | "month">("day");
    const [selectedSettlement, setSelectedSettlement] = useState<any>(null);

    // Helper to get date strings
    const getDateParams = () => {
        const end = new Date();
        const start = new Date();
        if (dateRange === 'today') {
            start.setHours(0, 0, 0, 0);
        } else if (dateRange === '7days') {
            start.setDate(start.getDate() - 7);
        } else if (dateRange === '30days') {
            start.setDate(start.getDate() - 30);
        } else if (dateRange === '90days') {
            start.setDate(start.getDate() - 90);
        }
        
        return {
            startDate: start.toISOString().split('T')[0],
            endDate: end.toISOString().split('T')[0]
        };
    };

    // --- FETCH SETTLEMENTS ---
    const { data: settlementsRaw, isLoading: isLoadingSettlements } = useQuery({
        queryKey: ['partnerSettlements', user?.outletId, groupMode, dateRange],
        queryFn: async () => {
            const params = new URLSearchParams({
                group: groupMode,
                ...getDateParams()
            });
            const res = await apiFetch(`/finance/partner/settlements?${params.toString()}`);
            return res || {};
        },
        enabled: !!user?.outletId
    });

    const handleExport = () => {
        const { startDate, endDate } = getDateParams();
        const token = localStorage.getItem('partnerAuthToken');
        const url = `${import.meta.env.VITE_API_URL}/finance/partner/settlements/export?startDate=${startDate}&endDate=${endDate}&token=${token}`;
        window.open(url, '_blank');
    };

    const settlements: any[] = settlementsRaw?.data || [];

    // Map backend status to user's desired flow: Processing → Available for Payout → Paid
    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'PENDING': return 'Processing';
            case 'AVAILABLE': 
            case 'AVAILABLE_FOR_PAYOUT': return 'Available for Payout';
            case 'PAID':
            case 'PROCESSED': return 'Paid';
            default: return status || 'Processing';
        }
    };

    const getStatusVariant = (status: string) => {
        switch (status) {
            case 'PAID':
            case 'PROCESSED': return 'default';
            case 'AVAILABLE': 
            case 'AVAILABLE_FOR_PAYOUT': return 'secondary';
            case 'PENDING': return 'outline';
            default: return 'outline';
        }
    };

    return (
        <div className="space-y-6">
            {/* Header / Title */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                        Finance & Settlements
                    </h1>
                    <p className="text-muted-foreground mt-1 flex items-center gap-2">
                        <Info className="h-4 w-4 text-primary" />
                        Note: Payments are processed on a daily basis.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Select value={dateRange} onValueChange={setDateRange}>
                        <SelectTrigger className="w-[180px] bg-background/50 backdrop-blur-sm border-primary/20">
                            <SelectValue placeholder="Date range" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="today">Today</SelectItem>
                            <SelectItem value="7days">Last 7 days</SelectItem>
                            <SelectItem value="30days">Last 30 days</SelectItem>
                            <SelectItem value="90days">Last 90 days</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button 
                        variant="outline" 
                        onClick={handleExport}
                        className="border-primary/20 hover:bg-primary/5 transition-colors"
                    >
                        <Download className="mr-2 h-4 w-4" /> Export Report
                    </Button>
                </div>
            </div>

            {/* Premium Stats Grid */}
            <TooltipProvider>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* 1. Period Revenue (Gross Sales) */}
                    <Card className="p-6 relative overflow-hidden group hover:shadow-lg transition-all duration-300 border-primary/10">
                        <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                            <IndianRupee className="h-16 w-16" />
                        </div>
                        <div className="flex items-start justify-between mb-4">
                            <div className="p-3 bg-emerald-500/10 rounded-xl">
                                <IndianRupee className="h-6 w-6 text-emerald-600" />
                            </div>
                            <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-400 px-2.5 py-1 rounded-full uppercase tracking-wider">
                                {dateRange === 'today' ? 'Today' : dateRange === '7days' ? 'Last 7 Days' : dateRange === '30days' ? 'Last 30 Days' : 'Last 90 Days'}
                            </span>
                        </div>
                        <h3 className="text-sm font-medium text-muted-foreground">
                            {dateRange === 'today' ? "Today's Earnings" : "Gross Revenue"}
                        </h3>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(stats.grossRevenue)}</p>
                        <p className="text-[11px] text-muted-foreground/80 mt-1.5 flex items-center gap-1">
                            Gross Sales before deductions
                        </p>
                    </Card>

                    {/* 2. Settlement Pending */}
                    <Card className="p-6 relative overflow-hidden group hover:shadow-lg transition-all duration-300 border-primary/10">
                        <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Wallet className="h-16 w-16" />
                        </div>
                        <div className="flex items-start justify-between mb-4">
                            <div className="p-3 bg-amber-500/10 rounded-xl">
                                <Wallet className="h-6 w-6 text-amber-600" />
                            </div>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Info className="h-4 w-4 text-muted-foreground cursor-help opacity-40 hover:opacity-100 transition-opacity" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-[200px]">
                                    <p className="text-xs">Approximate sum of completed orders waiting for the daily settlement cycle.</p>
                                </TooltipContent>
                            </Tooltip>
                        </div>
                        <h3 className="text-sm font-medium text-muted-foreground">Settlement Pending</h3>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(stats.pendingSettlement)}</p>
                        <div className="flex items-center justify-between mt-2">
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium cursor-pointer hover:underline">
                                View upcoming payouts →
                            </p>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span className="text-[10px] font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 px-2 py-0.5 rounded-md border border-amber-200/50 dark:border-amber-800/50">
                                        +{formatCurrency(stats.unsettledRevenue)} Upcoming
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p className="text-xs">Money from your latest orders (Today/Yesterday) currently in the 48-hour safety window. It will move to "Pending" once verified.</p>
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    </Card>

                    {/* 3. Platform Fees (Zordr Commission) */}
                    <Card className="p-6 relative overflow-hidden group hover:shadow-lg transition-all duration-300 border-primary/10">
                        <div className="flex items-start justify-between mb-4">
                            <div className="p-3 bg-primary/10 rounded-xl">
                                <TrendingUp className="h-6 w-6 text-primary" />
                            </div>
                            <Badge variant="secondary" className="text-[10px] font-bold">
                                {stats.commissionChange}
                            </Badge>
                        </div>
                        <h3 className="text-sm font-medium text-muted-foreground">Zordr Commission</h3>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(stats.zordrCommission)}</p>
                        <p className="text-[11px] text-muted-foreground/80 mt-1.5 line-clamp-1">
                            Total platform fees & deductions
                        </p>
                    </Card>

                    {/* 4. Estimated Net Payout */}
                    <Card className="p-6 relative overflow-hidden group hover:shadow-lg transition-all duration-300 border-primary/10 bg-gradient-to-br from-background via-background to-primary/5">
                        <div className="flex items-start justify-between mb-4">
                            <div className="p-3 bg-blue-500/10 rounded-xl">
                                <CheckCircle2 className="h-6 w-6 text-blue-600" />
                            </div>
                            <Badge variant="secondary" className="text-[10px] font-bold">
                                {stats.netRevenueChange}
                            </Badge>
                        </div>
                        <h3 className="text-sm font-medium text-muted-foreground">Estimated Net Payout</h3>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(stats.netRevenue)}</p>
                        <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-1.5">
                            Successfully transferred to bank
                        </p>
                    </Card>
                </div>
            </TooltipProvider>

            {/* Settlements Table */}
            <Card className="overflow-hidden border-primary/10 shadow-lg">
                <div className="p-6 border-b bg-muted/30 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold flex items-center gap-2">
                            <Banknote className="h-5 w-5 text-primary" />
                            Your Settlements
                        </h3>
                        <p className="text-sm text-muted-foreground">
                                History of daily settlements and payment status.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            {/* Grouping Filter */}
                            <div className="flex items-center bg-background/50 p-1 rounded-lg border border-primary/10 shadow-sm">
                                <Button 
                                    variant={groupMode === 'day' ? 'default' : 'ghost'} 
                                    size="sm" 
                                    onClick={() => setGroupMode('day')}
                                    className="h-7 text-[10px] px-3 font-bold rounded-md uppercase tracking-wider transition-all"
                                >
                                    Day
                                </Button>
                                <Button 
                                    variant={groupMode === 'week' ? 'default' : 'ghost'} 
                                    size="sm" 
                                    onClick={() => setGroupMode('week')}
                                    className="h-7 text-[10px] px-3 font-bold rounded-md uppercase tracking-wider transition-all"
                                >
                                    Weekly
                                </Button>
                                <Button 
                                    variant={groupMode === 'month' ? 'default' : 'ghost'} 
                                    size="sm" 
                                    onClick={() => setGroupMode('month')}
                                    className="h-7 text-[10px] px-3 font-bold rounded-md uppercase tracking-wider transition-all"
                                >
                                    Monthly
                                </Button>
                            </div>

                        </div>
                    </div>
                <ScrollArea className="h-[500px]">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/50 hover:bg-muted/50">
                                <TableHead className="font-bold">Date</TableHead>
                                <TableHead className="font-bold">Gross Sales</TableHead>
                                <TableHead className="font-bold">Zordr Commission</TableHead>
                                <TableHead className="font-bold">Estimated Net Payout</TableHead>
                                <TableHead className="font-bold">Status</TableHead>
                                <TableHead className="font-bold">Ratio of Prepaid / COD</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoadingSettlements ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-32 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                            <p className="text-sm text-muted-foreground">Loading your settlements...</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : settlements.length > 0 ? (
                                settlements.map((s: any, idx: number) => {
                                    const ratio = s.ratioPrepaidCod || "—";
                                    const isGrouped = s.isGrouped === true;

                                    return (
                                        <TableRow 
                                            key={s.id || idx} 
                                            className="hover:bg-primary/5 transition-colors duration-200 cursor-pointer group/row"
                                            onClick={() => setSelectedSettlement(s)}
                                        >
                                            <TableCell className="font-medium">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className={`h-4 w-4 ${isGrouped ? 'text-primary' : 'text-muted-foreground'}`} />
                                                    <div className="flex flex-col">
                                                        <span className={isGrouped ? "text-primary font-bold" : ""}>
                                                            {isGrouped ? s.id : (
                                                                new Date(s.startDate || s.date || Date.now()).toLocaleDateString('en-IN', {
                                                                    day: '2-digit',
                                                                    month: 'short',
                                                                    year: 'numeric'
                                                                })
                                                            )}
                                                        </span>
                                                        {isGrouped && (
                                                            <span className="text-[9px] text-muted-foreground uppercase">
                                                                {new Date(s.startDate).toLocaleDateString()} - {new Date(s.endDate).toLocaleDateString()}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-sm">
                                                {formatCurrency(s.totalSales || s.grossSales || 0)}
                                            </TableCell>
                                            <TableCell className="text-sm text-red-600/90 dark:text-red-400 font-medium">
                                                -{formatCurrency(s.platformFee || s.commission || 0)}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 line-clamp-1">
                                                    <ArrowDownLeft className="h-3.5 w-3.5 text-green-600" />
                                                    <span className="font-bold text-green-700 dark:text-green-400">
                                                        {formatCurrency(s.netPayout || s.finalAmount || 0)}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={getStatusVariant(s.status)}
                                                    className="font-semibold px-2.5 py-0.5 rounded-full"
                                                >
                                                    {s.status === 'PENDING' ? (
                                                        <Clock className="mr-1.5 h-3 w-3 animate-pulse" />
                                                    ) : (
                                                        <CheckCircle2 className="mr-1.5 h-3 w-3" />
                                                    )}
                                                    {getStatusLabel(s.status)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs font-medium text-muted-foreground flex items-center justify-between">
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[10px] text-muted-foreground/60 uppercase tracking-tighter">Prepaid / COD</span>
                                                    <span className="text-foreground">{ratio}</span>
                                                </div>
                                                <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover/row:opacity-100 transition-opacity">
                                                    <Info className="h-3 w-3" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                                        <div className="flex flex-col items-center gap-2">
                                            <Banknote className="h-8 w-8 opacity-20" />
                                            <p>No settlements found for this period.</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </ScrollArea>
                <div className="p-4 bg-muted/20 border-t border-primary/10">
                    <p className="text-[10px] text-center text-muted-foreground uppercase tracking-[0.2em] font-medium">
                        End of Statement
                    </p>
                </div>
            </Card>

            {/* Detailed Invoice Dialog */}
            <Dialog open={!!selectedSettlement} onOpenChange={(isOpen) => !isOpen && setSelectedSettlement(null)}>
                <DialogContent className="sm:max-w-[700px] gap-0 p-0 overflow-hidden border-primary/10 shadow-3xl">
                    <div className="bg-primary/5 p-6 flex items-start justify-between border-b">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-background rounded-2xl shadow-sm text-primary">
                                <Banknote className="h-6 w-6" />
                            </div>
                            <div>
                                <DialogTitle className="text-xl font-bold">
                                    {selectedSettlement?.isGrouped ? "Bulk Settlement Summary" : "Settlement Invoice"}
                                </DialogTitle>
                                <DialogDescription className="font-medium text-primary/80">
                                    {selectedSettlement?.id} ({selectedSettlement?.isGrouped ? "Grouped" : "Daily"})
                                </DialogDescription>
                            </div>
                        </div>
                        <Badge variant="outline" className="h-fit">
                            {getStatusLabel(selectedSettlement?.status)}
                        </Badge>
                    </div>

                    <div className="p-6 overflow-y-auto max-h-[70vh]">
                        {/* Summary Section */}
                        <div className="grid grid-cols-3 gap-6 mb-8">
                            <div className="space-y-1">
                                <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Gross Sales</p>
                                <p className="text-lg font-bold">{formatCurrency(selectedSettlement?.totalSales || 0)}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] uppercase font-bold text-red-500 tracking-wider">Commission</p>
                                <p className="text-lg font-bold text-red-600">-{formatCurrency(selectedSettlement?.platformFee || 0)}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] uppercase font-bold text-green-600 tracking-wider">Estimated Net Payout</p>
                                <p className="text-lg font-bold text-green-600">{formatCurrency(selectedSettlement?.netPayout || 0)}</p>
                            </div>
                        </div>

                        {/* Order Breakdown */}
                        <div className="space-y-4">
                            <h4 className="text-sm font-bold flex items-center gap-2 mb-2">
                                <TrendingUp className="h-4 w-4 text-primary" />
                                Order Details
                            </h4>
                            <div className="rounded-xl border border-primary/10 overflow-hidden">
                                <Table>
                                    <TableHeader className="bg-muted/30">
                                        <TableRow>
                                            <TableHead className="text-[10px] uppercase font-bold">Order No</TableHead>
                                            <TableHead className="text-[10px] uppercase font-bold">Details</TableHead>
                                            <TableHead className="text-[10px] uppercase font-bold text-right">Amount</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedSettlement?.orders?.length > 0 ? (
                                            selectedSettlement.orders.map((order: any, i: number) => (
                                                <TableRow key={i} className="hover:bg-primary/5">
                                                    <TableCell className="text-[11px] font-mono font-bold">{order.orderNumber}</TableCell>
                                                    <TableCell className="text-[11px]">
                                                        <div className="flex flex-col">
                                                            <span className="font-medium line-clamp-1">
                                                                {order.items?.map((it: any) => `${it.quantity}x ${it.name}`).join(", ") || "Order Revenue"}
                                                            </span>
                                                            <span className="text-[9px] text-muted-foreground">
                                                                {new Date(order.date).toLocaleString()}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-[11px] font-bold text-right">
                                                        {formatCurrency(order.total)}
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : selectedSettlement?.entries?.length > 0 ? (
                                            selectedSettlement.entries.map((entry: any, i: number) => (
                                                <TableRow key={i} className="hover:bg-primary/5">
                                                    <TableCell className="text-[11px] font-bold">
                                                        {new Date(entry.startDate).toLocaleDateString()}
                                                    </TableCell>
                                                    <TableCell className="text-[11px]">
                                                        Daily Settlement ({entry.orderCount} orders)
                                                    </TableCell>
                                                    <TableCell className="text-[11px] font-bold text-right">
                                                        {formatCurrency(entry.totalSales)}
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={3} className="text-center py-8 text-muted-foreground text-xs">
                                                    Processing detailed breakdown...
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>

                        <div className="mt-8 flex items-center justify-between p-4 bg-primary/5 rounded-xl border border-primary/10">
                            <div className="flex items-center gap-3">
                                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                                <span className="text-[11px] text-muted-foreground leading-tight">
                                    Approved and processed by Zordr Finance Team.
                                </span>
                            </div>
                            <Button size="sm" variant="outline" className="h-8 gap-2">
                                <Download className="h-3 w-3" />
                                Download PDF
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default Finance;
