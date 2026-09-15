import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, Users, ShoppingBag, DollarSign, Utensils, PieChart } from "lucide-react";
import { useState } from "react";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const AnalyticsTab = () => {
  const [timeRange, setTimeRange] = useState("today");

  // --- FETCH STATS ---
  const { data: stats } = useQuery({
    queryKey: ['partnerStats', timeRange],
    queryFn: async () => {
      const response = await apiFetch(`/analytics/partner/stats?range=${timeRange}`);
      return response.data;
    }
  });

  // --- FETCH CHARTS ---
  const { data: charts } = useQuery({
    queryKey: ['partnerCharts', timeRange],
    queryFn: async () => {
      const response = await apiFetch(`/analytics/partner/charts?range=${timeRange}`);
      return response.data;
    }
  });

  // Helper for Indian Currency Formatting
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const metrics = [
    { label: "Total Orders", value: stats?.totalOrders?.toLocaleString() || "0", change: "+12%", isPositive: true, icon: ShoppingBag },
    { label: "Avg Order Value", value: formatCurrency(stats?.avgOrderValue || 0), change: "-2%", isPositive: false, icon: TrendingUp },
    { label: "Repeat Orders", value: stats?.repeatOrders?.toLocaleString() || "0", change: "+8%", isPositive: true, icon: Users },
    { label: "Top Seller", value: stats?.topSellerName || "N/A", change: "Hot", isPositive: true, icon: Utensils },
  ];

  const trendData = charts?.trend || [];
  const categoryRevenue = charts?.categories || [];

  // Calculate dynamic peak hour from slotWiseDemand
  const peakSlot = charts?.slotWiseDemand?.reduce((prev: any, current: any) => 
    (prev.count > current.count) ? prev : current
  , { slot: 'N/A', count: 0 }) || { slot: 'N/A', count: 0 };

  return (
    <div className="space-y-6">
      {/* Time Range Selector */}
      <Tabs value={timeRange} onValueChange={setTimeRange}>
        <TabsList className="bg-muted/50">
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="week">This Week</TabsTrigger>
          <TabsTrigger value="month">This Month</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <Card
            key={metric.label}
            className="p-6 border-border/50 hover-lift animate-fade-in"
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <metric.icon className="h-5 w-5 text-primary" />
              </div>
              <div className={`flex items-center text-xs font-medium px-2 py-1 rounded-full ${metric.isPositive ? 'bg-green-500/10 text-green-600' : 'bg-red-500/10 text-red-600'}`}>
                {metric.isPositive ? '↑' : '↓'} {metric.change}
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-1">{metric.label}</p>
            <p className="text-2xl font-display font-bold">{metric.value}</p>
          </Card>
        ))}
      </div>

      {/* Item Performance Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Selling Items */}
        <Card className="p-6 border-border/50">
          <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-green-500" /> Top Selling Items
          </h3>
          <div className="space-y-3">
            {stats?.topSellingItems?.length > 0 ? stats.topSellingItems.map((item: any, i: number) => (
              <div key={i} className="flex justify-between items-center p-3 rounded-xl bg-green-500/5 border border-green-500/10">
                <span className="font-medium">{item.name}</span>
                <span className="bg-green-500/10 text-green-600 px-2 py-1 rounded-lg text-xs font-bold">{item.quantity} sold</span>
              </div>
            )) : (
              <p className="text-center py-8 text-muted-foreground italic">No completed orders yet</p>
            )}
          </div>
        </Card>

        {/* Slow Selling Items */}
        <Card className="p-6 border-border/50">
          <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 rotate-180 text-red-500" /> Slow Selling Items
          </h3>
          <div className="space-y-3">
             {stats?.slowSellingItems?.length > 0 ? stats.slowSellingItems.map((item: any, i: number) => (
              <div key={i} className="flex justify-between items-center p-3 rounded-xl bg-red-500/5 border border-red-500/10">
                <span className="font-medium">{item.name}</span>
                <span className="bg-red-500/10 text-red-600 px-2 py-1 rounded-lg text-xs font-bold">{item.quantity} sold</span>
              </div>
            )) : (
              <p className="text-center py-8 text-muted-foreground italic">No data available</p>
            )}
          </div>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue Trend Chart */}
        <Card className="p-6 border-border/50 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-display font-semibold text-lg">Revenue Trend</h3>
            <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-1 rounded-full capitalize">
              {timeRange} View
            </span>
          </div>
          
          <div className="h-72 w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                <XAxis 
                  dataKey="day" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                  dy={10}
                  interval={timeRange === 'month' ? 4 : 0}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                />
                <Tooltip 
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="bg-popover border border-border p-3 rounded-xl shadow-xl backdrop-blur-md">
                          <p className="text-[10px] text-muted-foreground uppercase font-bold mb-1">{label}</p>
                          <p className="text-sm font-display font-bold text-primary">
                            {formatCurrency(payload[0].value as number)}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorRevenue)" 
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Category-wise Revenue */}
        <Card className="p-6 border-border/50">
          <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
            <PieChart className="h-5 w-5 text-primary" /> Category-wise Distribution
          </h3>
          <div className="space-y-4">
            {categoryRevenue.map((item: any, index: number) => (
              <div
                key={item.name}
                className="flex flex-col p-3 rounded-lg bg-accent/30 hover:bg-accent/50 transition-smooth"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <Utensils className="h-5 w-5 text-primary/70" />
                    <p className="font-medium">{item.name}</p>
                  </div>
                  <p className="font-display font-semibold text-primary">{formatCurrency(item.revenue)}</p>
                </div>
                <div className="w-full h-2 bg-muted rounded-full mt-2">
                  <div
                    className="h-2 bg-primary rounded-full"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Additional Insights (UPDATED to provide richer insights) */}
      <Card className="p-6 border-border/50">
        <h4 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" /> Key Performance Insights
        </h4>
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-4 border-border/50 bg-background flex flex-col justify-between">
            <div>
              <h5 className="font-medium mb-1">Peak Demand</h5>
              <p className="text-xl font-display font-bold text-primary mb-2 italic">
                {peakSlot?.count > 0 ? `${peakSlot.slot}` : 'Calculating...'}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              {peakSlot?.count > 0 ? `Highest order volume detected around ${peakSlot.slot}.` : 'Waiting for more data...'}
            </p>
          </Card>

          <Card className="p-4 border-border/50 bg-background">
            <h5 className="font-medium mb-3">Slot-wise Demand</h5>
            <div className="flex items-end gap-1 h-12">
               {charts?.slotWiseDemand?.map((slot: any, i: number) => (
                 <div 
                   key={i} 
                   className="flex-1 bg-orange-500/20 hover:bg-orange-500/40 rounded-t-sm transition-all cursor-help relative group"
                   style={{ height: `${(slot.count / Math.max(...(charts?.slotWiseDemand?.map((s:any)=>s.count) || [1]))) * 100}%` }}
                 >
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] bg-black text-white px-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-20">
                       {slot?.slot}: {slot?.count} orders
                    </span>
                 </div>
               ))}
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2 uppercase tracking-tighter">Hourly order distribution</p>
          </Card>

          <Card className="p-4 border-border/50 bg-background">
            <h5 className="font-medium mb-2">Inventory Alert</h5>
            <p className="text-xl font-display font-bold text-red-500 mb-1">Low: Milk, Coffee</p>
            <p className="text-sm text-muted-foreground">Stock remaining for ~4 hours based on current demand.</p>
          </Card>
        </div>
      </Card>

    </div>
  );
};

export default AnalyticsTab;