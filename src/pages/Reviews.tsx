import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, MessageSquare } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, subDays, startOfDay, endOfDay } from "date-fns";

const Reviews = () => {
    const [dateRange, setDateRange] = useState("30"); // Default to last 30 days

    const getDateParams = () => {
        const end = endOfDay(new Date());
        let start;
        if (dateRange === "today") {
            start = startOfDay(new Date());
        } else {
            start = startOfDay(subDays(new Date(), parseInt(dateRange)));
        }
        return {
            startDate: start.toISOString(),
            endDate: end.toISOString()
        };
    };

    const { startDate, endDate } = getDateParams();

    // Fetch aggregated item-wise ratings
    const { data: aggregateData, isLoading: isLoadingAggregate } = useQuery({
        queryKey: ['reviews-aggregate', startDate, endDate],
        queryFn: async () => {
            const response = await apiFetch(`/reviews/partner/aggregate?startDate=${startDate}&endDate=${endDate}`);
            return response.data;
        }
    });

    // Fetch raw recent reviews list
    const { data: rawReviews, isLoading: isLoadingRaw } = useQuery({
        queryKey: ['reviews-list', startDate, endDate],
        queryFn: async () => {
            const response = await apiFetch(`/reviews/partner/list?startDate=${startDate}&endDate=${endDate}`);
            return response.data;
        }
    });

    // Sort aggregate data by total Reviews (descending)
    const sortedAggregate = aggregateData ? [...aggregateData].sort((a, b) => b.totalReviews - a.totalReviews) : [];

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Customer Reviews</h1>
                    <p className="text-muted-foreground mt-2">
                        Monitor your menu item ratings and see what your customers are saying.
                    </p>
                </div>

                <Select value={dateRange} onValueChange={setDateRange}>
                    <SelectTrigger className="w-full md:w-[180px] bg-background">
                        <SelectValue placeholder="Select range" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="today">Today</SelectItem>
                        <SelectItem value="7">Last 7 days</SelectItem>
                        <SelectItem value="30">Last 30 days</SelectItem>
                        <SelectItem value="90">Last 90 days</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Average Rating</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <div className="text-3xl font-bold">
                                {aggregateData && aggregateData.length > 0 
                                    ? (aggregateData.reduce((acc: number, curr: any) => acc + (curr.averageRating * curr.totalReviews), 0) / 
                                       aggregateData.reduce((acc: number, curr: any) => acc + curr.totalReviews, 0)).toFixed(1)
                                    : '0.0'
                                }
                            </div>
                            <Star className="h-6 w-6 text-amber-500 fill-amber-500" />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Weighted across all items</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Reviews</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <div className="text-3xl font-bold">
                                {aggregateData?.reduce((acc: number, curr: any) => acc + curr.totalReviews, 0) || 0}
                            </div>
                            <MessageSquare className="h-6 w-6 text-primary" />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Total feedback received</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Highest Rated</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-bold truncate">
                            {sortedAggregate[0]?.itemName || 'N/A'}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {sortedAggregate[0] ? `${sortedAggregate[0].averageRating.toFixed(1)} stars` : 'No data yet'}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Feedback Items</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold">
                            {aggregateData?.length || 0}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Unique menu items reviewed</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Aggregated Table Column (takes 2 col spaces on large screens) */}
                <div className="lg:col-span-2">
                    <Card className="h-full">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Star className="w-5 h-5 text-primary" />
                                Menu Item Ratings
                            </CardTitle>
                            <CardDescription>
                                Average ratings based on customer feedback.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoadingAggregate ? (
                                <div className="space-y-3">
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                </div>
                            ) : sortedAggregate?.length === 0 ? (
                                <div className="py-10 text-center text-muted-foreground">
                                    No reviews collected yet.
                                </div>
                            ) : (
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Item Name</TableHead>
                                                <TableHead>Category</TableHead>
                                                <TableHead className="text-right">Total Reviews</TableHead>
                                                <TableHead className="text-right">Avg Rating</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {sortedAggregate.map((item: any) => (
                                                <TableRow key={item.itemId}>
                                                    <TableCell className="font-medium text-foreground">{item.itemName}</TableCell>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="font-normal">
                                                            {item.category || 'Uncategorized'}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">{item.totalReviews || 0}</TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <span className="font-semibold">{(item.averageRating || 0).toFixed(1)}</span>
                                                            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Recent Reviews Feed Column */}
                <div className="lg:col-span-1 border rounded-lg bg-card shadow-sm overflow-hidden flex flex-col h-[600px] lg:h-auto">
                    <div className="px-6 py-5 border-b bg-muted/40 flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-primary" />
                        <div>
                            <h3 className="font-semibold text-lg">Recent Feedback</h3>
                            <p className="text-sm text-muted-foreground">Latest customer comments</p>
                        </div>
                    </div>

                    <ScrollArea className="flex-1">
                        <div className="p-6">
                            {isLoadingRaw ? (
                                <div className="space-y-4">
                                    <Skeleton className="h-24 w-full rounded-lg" />
                                    <Skeleton className="h-24 w-full rounded-lg" />
                                    <Skeleton className="h-24 w-full rounded-lg" />
                                </div>
                            ) : rawReviews?.length === 0 ? (
                                <div className="py-10 text-center text-muted-foreground">
                                    No comments yet.
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {rawReviews?.map((review: any) => (
                                        <div key={review.id} className="p-4 rounded-xl border bg-background space-y-3">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-semibold text-sm">{review.customerName}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {new Date(review.date).toLocaleDateString(undefined, {
                                                            month: 'short', day: 'numeric', year: 'numeric'
                                                        })}
                                                    </p>
                                                </div>
                                                <div className="flex bg-amber-100 text-amber-800 px-2 py-1 rounded-md items-center gap-1">
                                                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                                    <span className="text-xs font-bold">{review.rating}</span>
                                                </div>
                                            </div>

                                            <Badge variant="outline" className="text-xs">
                                                {review.itemName}
                                            </Badge>

                                            {review.comment && (
                                                <p className="text-sm text-foreground/90 italic border-l-2 border-primary/50 pl-3">
                                                    "{review.comment}"
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </ScrollArea>
                </div>
            </div>
        </div>
    );
};

export default Reviews;
