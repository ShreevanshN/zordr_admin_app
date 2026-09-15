import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Edit, Trash2, Calendar, Tag, Users, Clock, Percent, IndianRupee, Globe } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

interface Offer {
  id: string;
  code: string;
  description: string;
  discountType: string;
  value: number;
  minOrderVal: number;
  validUntil: string;
  isActive: boolean;
  // Enhanced
  usageLimitPerUser?: number;
  startTime?: string;
  endTime?: string;
  maxDiscount?: number;
  outletId?: string | null;
  source?: string;
}

const OffersTab = () => {
  const queryClient = useQueryClient();
  const [offerType, setOfferType] = useState<"outlet" | "aggregator">("outlet");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // --- FETCH OFFERS ---
  const { data: offers = [], isLoading } = useQuery({
    queryKey: ['partnerOffers'],
    queryFn: async () => {
      const response = await apiFetch('/offers/partner/offers');
      return response.data;
    }
  });

  // --- CREATE OFFER MUTATION ---
  const createOfferMutation = useMutation({
    mutationFn: (newOffer: any) => apiFetch('/offers/partner/offers', { method: 'POST', data: newOffer }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerOffers'] });
      toast.success("Offer created successfully");
      setIsCreateOpen(false);
    },
    onError: (err: any) => toast.error(err.message || "Failed to create offer")
  });

  // --- TOGGLE OFFER MUTATION ---
  const toggleOfferMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string, isActive: boolean }) =>
      apiFetch(`/offers/partner/offers/${id}/toggle`, { method: 'PUT', data: { isActive } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerOffers'] });
      toast.success("Offer status updated");
    },
    onError: (err: any) => toast.error(err.message || "Failed to update offer")
  });

  // --- DELETE OFFER MUTATION ---
  const deleteOfferMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/offers/partner/offers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerOffers'] });
      toast.success("Offer deleted successfully");
    },
    onError: (err: any) => toast.error(err.message || "Failed to delete offer")
  });

  const handleCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const data = {
      name: formData.get('name'),
      code: formData.get('code'),
      discountType: formData.get('discountType'),
      value: formData.get('value'),
      minOrder: formData.get('minOrder'),
      validity: formData.get('validity'),
      // Enhanced Fields
      usageLimitPerUser: formData.get('usageLimitPerUser'),
      startTime: formData.get('startTime'),
      endTime: formData.get('endTime'),
    };
    createOfferMutation.mutate(data);
  };



  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-card p-4 rounded-xl border border-border/50 shadow-sm">
        <div>
          <h3 className="font-display font-semibold text-xl">Offers & Coupons</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Create deals to boost your sales.
          </p>
        </div>

        {/* OFFER TYPE TOGGLE & CREATE BUTTON (UPDATED) */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
            <Button
              variant={offerType === "outlet" ? "default" : "ghost"}
              size="sm"
              onClick={() => setOfferType("outlet")}
              className="text-sm"
            >
              <Tag className="h-4 w-4 mr-2" /> Outlet Offers
            </Button>
            <Button
              variant={offerType === "aggregator" ? "default" : "ghost"}
              size="sm"
              onClick={() => setOfferType("aggregator")}
              className="text-sm"
            >
              <Globe className="h-4 w-4 mr-2" /> Aggregator Offers
            </Button>
          </div>

          <Sheet open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <SheetTrigger asChild>
              <Button className="group w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2 transition-transform group-hover:rotate-90" />
                Create Offer
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full sm:w-[540px] overflow-y-auto">
              <form onSubmit={handleCreateOffer}>
                <SheetHeader className="mb-6">
                  <SheetTitle>Create New Offer</SheetTitle>
                  <SheetDescription>
                    Configure the rules, validity and target audience for this discount coupon.
                  </SheetDescription>
                </SheetHeader>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Offer Name</Label>
                      <Input id="name" name="name" placeholder="e.g. Monsoon Madness" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="code">Coupon Code</Label>
                      <Input id="code" name="code" placeholder="e.g. MONSOON50" className="uppercase" required />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Discount Type</Label>
                      <div className="flex rounded-md shadow-sm">
                        <div className="relative flex-1">
                          <Select name="discountType" defaultValue="PERCENTAGE">
                            <SelectTrigger className="rounded-r-none">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                              <SelectItem value="FLAT">Flat Amount</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="value">Value</Label>
                      <div className="relative">
                        <Input id="value" name="value" placeholder="20" type="number" className="pl-8" required />
                        <span className="absolute left-3 top-2.5 text-muted-foreground text-xs">
                          <Percent className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="min-order">Minimum Order Value (₹)</Label>
                      <Input id="min-order" name="minOrder" placeholder="150" type="number" />
                    </div>

                    {/* USAGE LIMIT PER USER (ADDED) */}
                    <div className="space-y-2">
                      <Label htmlFor="usage-limit">Usage Limit Per User</Label>
                      <Input id="usage-limit" name="usageLimitPerUser" placeholder="1" type="number" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Valid Until</Label>
                      <Input type="date" name="validity" required />
                    </div>
                    <div className="space-y-2">
                      <Label>Valid To</Label>
                      <Input type="date" name="validTo" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Time Slot (Start)</Label>
                      <Input type="time" name="startTime" defaultValue="09:00" />
                    </div>
                    <div className="space-y-2">
                      <Label>Time Slot (End)</Label>
                      <Input type="time" name="endTime" defaultValue="21:00" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Applicable To</Label>
                    <Select defaultValue="all">
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Items</SelectItem>
                        <SelectItem value="breakfast">Breakfast Category</SelectItem>
                        <SelectItem value="lunch">Lunch Category</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Target Audience</Label>
                    <Select defaultValue="all">
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Customers</SelectItem>
                        <SelectItem value="new">First Time Customers</SelectItem>
                        <SelectItem value="loyal">Loyal Customers (5+ orders)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <SheetFooter className="mt-8">
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createOfferMutation.isPending}>
                    {createOfferMutation.isPending ? "Creating..." : "Launch Offer"}
                  </Button>
                </SheetFooter>
              </form>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Offers Grid (UPDATED) */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {offers
          .filter((o: Offer) => offerType === 'outlet' ? o.outletId !== null : o.outletId === null)
          .map((offer: Offer) => (
            <Card key={offer.id} className="p-5 border-border/50 hover:border-primary/20 hover:shadow-lg transition-all group">
              <div className="flex justify-between items-start mb-4">
                <Badge
                  variant={offer.isActive ? "default" : "secondary"}
                  className={`cursor-pointer ${offer.isActive ? "bg-success hover:bg-success/90" : ""}`}
                  onClick={() => {
                    if (offer.outletId === null) return; // Cannot toggle aggregator offers
                    toggleOfferMutation.mutate({ id: offer.id, isActive: !offer.isActive });
                  }}
                >
                  {offer.isActive ? "Active" : "Inactive"}
                </Badge>
                {offer.outletId !== null && (
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8"><Edit className="h-4 w-4" /></Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => {
                        if (confirm("Are you sure you want to delete this offer?")) {
                          deleteOfferMutation.mutate(offer.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              <h4 className="font-semibold text-lg mb-1">{offer.description}</h4>
              <p className="text-xs text-muted-foreground mb-2 font-mono bg-muted px-2 py-1 rounded w-fit">{offer.code}</p>
              <p className="text-3xl font-display font-bold text-primary mb-4 tracking-tight">
                {offer.discountType === 'PERCENTAGE' ? `${offer.value}% OFF` : `₹${offer.value} OFF`}
              </p>

              <div className="space-y-3 pt-4 border-t border-border/50">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Tag className="h-3.5 w-3.5" /> Min Order
                  </span>
                  <span className="font-medium">₹{offer.minOrderVal}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5" /> Valid Until
                  </span>
                  <span className="font-medium">{new Date(offer.validUntil).toLocaleDateString()}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>

      {/* Aggregator Empty State */}
      {offerType === "aggregator" && offers.filter((o: Offer) => o.outletId === null).length === 0 && (
        <div className="text-center py-20 bg-muted/20 rounded-xl border-2 border-dashed">
          <Globe className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <h3 className="font-semibold text-lg">No Aggregator Offers Configured</h3>
          <p className="text-muted-foreground">Aggregator-level offers are managed by the Zordr Admin.</p>
        </div>
      )}

      {/* Outlet Empty State */}
      {offerType === "outlet" && offers.filter((o: Offer) => o.outletId !== null).length === 0 && (
        <div className="text-center py-20 bg-muted/20 rounded-xl border-2 border-dashed">
          <Tag className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <h3 className="font-semibold text-lg">No Outlet Offers Found</h3>
          <p className="text-muted-foreground">Click "Create Offer" to launch your first discount coupon.</p>
        </div>
      )}
    </div>
  );
};

export default OffersTab;