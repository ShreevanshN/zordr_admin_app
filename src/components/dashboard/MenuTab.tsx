import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Search, Edit, Trash2, Star, Image as ImageIcon, X, UtensilsCrossed, RefreshCw, Loader2, Upload, Check } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { usePartner } from "@/context/PartnerContext";

interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
  readyToPick?: boolean;
  veg: boolean;
  rating: number;
  description: string;
  image?: string;
  prepTime?: number;
  dailyStock?: boolean;
  dailyLimit?: number;
  inventoryCount?: number;
  availableMealTimes?: string[];
}

const MEAL_TIMES = [
  { value: 'breakfast', label: '🌅 Breakfast', timing: '9:00 AM - 11:00 AM' },
  { value: 'lunch', label: '🍽️ Lunch', timing: '11:00 AM - 2:00 PM' },
  { value: 'snacks', label: '🍿 Snacks', timing: '2:00 PM - 5:00 PM' }
];

const MenuTab = () => {
  const { user } = usePartner();
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    category: "Snacks",
    price: "",
    veg: "veg",
    description: "",
    image: "",
    readyToPick: false,
    prepTime: "",
    dailyStock: false,
    dailyLimit: "0",
    availableMealTimes: []
  });

  // --- FETCH MENU ---
  const { data: menuItems = [], isLoading } = useQuery({
    queryKey: ['partnerMenu'],
    queryFn: async () => {
      const response = await apiFetch('/menu/partner/menu');
      return response.data || [];
    }
  });

  // --- FETCH CATEGORIES ---
  const { data: categoriesData = [] } = useQuery({
    queryKey: ['categories', user?.outletId],
    queryFn: async () => {
      const response = await apiFetch(`/categories${user?.outletId ? `?outletId=${user.outletId}` : ''}`);
      return response.data || [];
    },
    enabled: !!user?.outletId
  });

  // --- MUTATIONS ---
  const addMutation = useMutation({
    mutationFn: (data: any) => apiFetch('/menu/partner/menu', { method: 'POST', data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
      toast.success("Item Added Successfully");
      setIsDialogOpen(false);
    },
    onError: (err: any) => toast.error(err.message || "Failed to add item")
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiFetch(`/menu/partner/menu/${id}`, { method: 'PUT', data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
      toast.success("Item Updated Successfully");
      setIsDialogOpen(false);
    },
    onError: (err: any) => toast.error(err.message || "Failed to update item")
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/menu/partner/menu/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
      toast.success("Item Deleted Successfully");
    },
    onError: (err: any) => toast.error(err.message || "Failed to delete item")
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: ({ id, available }: { id: string; available: boolean }) =>
      apiFetch(`/menu/partner/menu/${id}`, { method: 'PUT', data: { available } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
      toast.success(variables.available ? "Item marked In Stock" : "Item marked Out of Stock");
    },
    onError: (err: any) => toast.error(err.message || "Failed to update availability")
  });

  const toggleReadyToPickMutation = useMutation({
    mutationFn: ({ id, readyToPick }: { id: string; readyToPick: boolean }) => {
      return apiFetch(`/menu/partner/menu/${id}`, { method: 'PUT', data: { readyToPick } });
    },
    onMutate: async ({ id, readyToPick }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['partnerMenu'] });

      // Snapshot previous value
      const previousMenu = queryClient.getQueryData(['partnerMenu']);

      // Optimistically update
      queryClient.setQueryData(['partnerMenu'], (old: MenuItem[] | undefined) => {
        if (!old) return old;
        return old.map(item =>
          item.id === id ? { ...item, readyToPick } : item
        );
      });


      return { previousMenu };
    },
    onSuccess: (_, variables) => {
      toast.success(variables.readyToPick ? "Item Ready to Pick" : "Item Not Ready to Pick");
    },
    onError: (err: any, _, context) => {
      // Rollback on error
      if (context?.previousMenu) {
        queryClient.setQueryData(['partnerMenu'], context.previousMenu);
      }
      console.error('Failed to update readyToPick:', err); // Debug log
      toast.error(err.message || "Failed to update ready status");
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
    }
  });

  const resetStockMutation = useMutation({
    mutationFn: () => apiFetch('/menu/partner/reset-stock', { method: 'POST', data: { category: categoryFilter } }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
      toast.success(res.message || "Stock reset successfully");
    },
    onError: (err: any) => toast.error(err.message || "Failed to reset stock")
  });

  // Handlers
  const handleEdit = (item: MenuItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      category: item.category,
      price: item.price.toString(),
      veg: item.veg ? "veg" : "non-veg",
      description: item.description,
      image: item.image || "",
      readyToPick: item.readyToPick || false,
      prepTime: item.prepTime ? item.prepTime.toString() : "",
      dailyStock: item.dailyStock || false,
      dailyLimit: item.dailyLimit?.toString() || "0",
      availableMealTimes: item.availableMealTimes || []
    });
    setIsDialogOpen(true);
  };

  const handleAddNew = () => {
    setEditingItem(null);
    setFormData({
      name: "",
      category: "Snacks",
      price: "",
      veg: "veg",
      description: "",
      image: "",
      readyToPick: false,
      prepTime: "",
      dailyStock: false,
      dailyLimit: "0",
      availableMealTimes: []
    });
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    const payload = {
      name: formData.name,
      category: formData.category,
      price: parseFloat(formData.price),
      veg: formData.veg === "veg",
      description: formData.description,
      image: formData.image,
      readyToPick: formData.readyToPick,
      prepTime: formData.prepTime ? parseInt(formData.prepTime) : null,
      dailyStock: formData.dailyStock,
      dailyLimit: parseInt(formData.dailyLimit) || 0,
      availableMealTimes: formData.availableMealTimes
    };

    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data: payload });
    } else {
      addMutation.mutate(payload);
    }
  };

  const handleSync = () => {
    setIsSyncing(true);
    // Simulate sync or trigger a real backend sync if needed
    queryClient.invalidateQueries({ queryKey: ['partnerMenu'] });
    setTimeout(() => {
      setIsSyncing(false);
      toast.success("Menu Synced Successfully");
    }, 1000);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 2MB limit
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image size too large (max 2MB)");
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await apiFetch('/upload', {
        method: 'POST',
        data: formData
      });

      if (response.success && response.url) {
        setFormData(prev => ({ ...prev, image: response.url }));
        toast.success("Image uploaded successfully");
      } else {
        toast.error("Failed to get image URL");
      }
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || "Image upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const filteredItems = categoryFilter === "all"
    ? menuItems
    : menuItems.filter((item: MenuItem) => item.category === categoryFilter);

  // Further filter by search query
  const searchedItems = filteredItems.filter((item: MenuItem) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) return <div className="flex justify-center h-96 items-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Controls */}
      <div className="flex flex-col xl:flex-row justify-between gap-4 bg-card p-4 rounded-xl border border-border/50 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search menu items..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categoriesData.map((cat: any) => (
                <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={handleSync} disabled={isSyncing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Menu'}
          </Button>

          <Button 
            variant="outline" 
            className="text-orange-600 border-orange-200 hover:bg-orange-50"
            onClick={() => {
              if (confirm(`Reset all ${categoryFilter === 'all' ? '' : categoryFilter} stock counts to zero?`)) {
                resetStockMutation.mutate();
              }
            }}
            disabled={resetStockMutation.isPending}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${resetStockMutation.isPending ? 'animate-spin' : ''}`} />
            Reset Stock
          </Button>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="group" onClick={handleAddNew}>
                <Plus className="h-4 w-4 mr-2 transition-transform group-hover:rotate-90" />
                Add Item
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[750px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingItem ? "Edit Menu Item" : "Add New Item"}</DialogTitle>
                <DialogDescription>
                  Make changes to your menu here. Click save when you're done.
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 py-4">
                {/* Left Column: Basic Info */}
                <div className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Item Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Butter Chicken"
                      className="h-10"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="desc" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</Label>
                    <Textarea
                      id="desc"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Ingredients, preparation style..."
                      className="min-h-[80px] resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="price" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Price (₹)</Label>
                      <Input
                        id="price"
                        type="number"
                        value={formData.price}
                        onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                        className="h-10"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="category" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category</Label>
                      <Select value={formData.category} onValueChange={(val) => setFormData({ ...formData, category: val })}>
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {categoriesData.map((cat: any) => (
                            <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-1.5 pt-1">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dietary Type</Label>
                    <RadioGroup value={formData.veg} onValueChange={(val) => setFormData({ ...formData, veg: val })} className="flex gap-4">
                      <div className="flex items-center space-x-2 border rounded-lg px-3 py-2 cursor-pointer hover:bg-accent flex-1">
                        <RadioGroupItem value="veg" id="r1" />
                        <Label htmlFor="r1" className="text-success font-medium cursor-pointer text-sm">Veg</Label>
                      </div>
                      <div className="flex items-center space-x-2 border rounded-lg px-3 py-2 cursor-pointer hover:bg-accent flex-1">
                        <RadioGroupItem value="non-veg" id="r2" />
                        <Label htmlFor="r2" className="text-destructive font-medium cursor-pointer text-sm">Non-Veg</Label>
                      </div>
                    </RadioGroup>
                  </div>
                </div>

                {/* Right Column: Media & Stock */}
                <div className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Item Image</Label>
                    <div className="flex items-start gap-4">
                      <div className="h-20 w-20 bg-muted/50 rounded-lg border border-dashed border-muted-foreground/30 flex items-center justify-center overflow-hidden relative group shrink-0">
                        {formData.image ? (
                          <>
                            <img src={formData.image} alt="Preview" className="w-full h-full object-cover" />
                            <button type="button" onClick={() => setFormData({ ...formData, image: "" })} className="absolute inset-0 bg-black/40 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><X className="h-4 w-4" /></button>
                          </>
                        ) : <ImageIcon className="h-6 w-6 text-muted-foreground/30" />}
                        {isUploading && <div className="absolute inset-0 bg-background/80 flex items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <Input id="image-upload" type="file" accept="image/*" onChange={handleImageUpload} disabled={isUploading} className="h-9 text-xs" />
                        <p className="text-[10px] text-muted-foreground">Square image, Max 2MB.</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/30 p-3 rounded-lg border border-border/50 space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-1.5">
                        <Label htmlFor="prepTime" className="text-[10px] font-bold uppercase text-muted-foreground">Prep Time (min)</Label>
                        <Input id="prepTime" type="number" value={formData.prepTime} onChange={(e) => setFormData({ ...formData, prepTime: e.target.value })} className="h-8" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                       <div className="flex items-center justify-between bg-background/50 p-2 rounded border border-border/40">
                         <Label htmlFor="dailyStock" className="text-[10px] font-bold">Auto Reset</Label>
                         <Switch id="dailyStock" checked={formData.dailyStock} onCheckedChange={(checked) => setFormData({ ...formData, dailyStock: checked })} className="scale-75" />
                       </div>
                       <div className="flex items-center justify-between bg-background/50 p-2 rounded border border-border/40">
                         <Label htmlFor="readyToPick" className="text-[10px] font-bold">Ready to Pick</Label>
                         <Switch id="readyToPick" checked={formData.readyToPick} onCheckedChange={(checked) => setFormData({ ...formData, readyToPick: checked })} className="scale-75" />
                       </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Availability</Label>
                    <div className="grid grid-cols-1 gap-1">
                      {MEAL_TIMES.map((mealTime) => (
                        <div key={mealTime.value} className="flex items-center space-x-2 border border-border/40 rounded-md p-1.5 hover:bg-accent/50 transition-colors">
                          <Checkbox
                            id={`mealtime-${mealTime.value}`}
                            checked={formData.availableMealTimes.includes(mealTime.value)}
                            onCheckedChange={(checked) => {
                              const newMealTimes = checked 
                                ? [...formData.availableMealTimes, mealTime.value]
                                : formData.availableMealTimes.filter(mt => mt !== mealTime.value);
                              setFormData({ ...formData, availableMealTimes: newMealTimes });
                            }}
                          />
                          <Label htmlFor={`mealtime-${mealTime.value}`} className="cursor-pointer flex-1 flex justify-between items-center text-xs">
                            <span className="font-medium text-[11px]">{mealTime.label.split(' ')[1]}</span>
                            <span className="text-[9px] text-muted-foreground bg-secondary/30 px-1.5 py-0.5 rounded">{mealTime.timing}</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={addMutation.isPending || updateMutation.isPending}>
                  {addMutation.isPending || updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Menu Items Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {searchedItems.map((item: MenuItem) => (
          <Card
            key={item.id}
            className="p-4 border-border/50 hover:border-primary/20 hover:shadow-md transition-all flex flex-col sm:flex-row gap-4"
          >
            {/* Item Image Placeholder */}
            <div className="w-full sm:w-32 h-32 bg-secondary/50 rounded-lg flex items-center justify-center shrink-0 self-center sm:self-start overflow-hidden">
              {item.image ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" /> : <UtensilsCrossed className="h-8 w-8 text-muted-foreground/30" />}
            </div>

            <div className="flex-1 flex flex-col justify-between min-w-0">
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-lg truncate">{item.name}</h4>
                      <div className={`w-4 h-4 border-2 rounded flex items-center justify-center shrink-0 ${item.veg ? 'border-success' : 'border-destructive'}`}>
                        <div className={`w-2 h-2 rounded-full ${item.veg ? 'bg-success' : 'bg-destructive'}`} />
                      </div>
                    </div>
                    <Badge variant="outline" className="mt-1 text-xs font-normal">{item.category}</Badge>
                    {item.prepTime && (
                      <Badge variant="secondary" className="mt-1 ml-2 text-xs font-normal">
                        🕐 {item.prepTime} min
                      </Badge>
                    )}
                    {item.dailyStock && (
                      <Badge variant="secondary" className="mt-1 ml-2 text-xs font-normal bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                        📅 Daily
                      </Badge>
                    )}
                    {item.dailyLimit ? (
                      <Badge variant="secondary" className={`mt-1 ml-2 text-xs font-normal ${item.inventoryCount && item.inventoryCount >= item.dailyLimit ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                        📦 {item.dailyLimit - (item.inventoryCount || 0)}/{item.dailyLimit} left
                      </Badge>
                    ) : null}
                    {item.availableMealTimes && item.availableMealTimes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.availableMealTimes.map((mealTime) => {
                          const mealTimeInfo = MEAL_TIMES.find(m => m.value === mealTime);
                          return mealTimeInfo ? (
                            <Badge key={mealTime} variant="secondary" className="text-[10px] font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200/50 flex items-center gap-1.5 py-1">
                              <span>{mealTimeInfo.label}</span>
                              <span className="opacity-60 text-[9px] border-l border-purple-300 dark:border-purple-700 pl-1.5 ml-1">
                                {mealTimeInfo.timing}
                              </span>
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    )}
                    {item.availableMealTimes && item.availableMealTimes.length === 0 && (
                      <Badge variant="secondary" className="mt-1 ml-2 text-xs font-normal bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300">
                        ✓ All Day
                      </Badge>
                    )}
                  </div>
                  <p className="font-display font-bold text-lg text-primary whitespace-nowrap">₹{item.price}</p>
                </div>
                <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{item.description}</p>
              </div>

              <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={item.available}
                    onCheckedChange={(checked) => toggleAvailabilityMutation.mutate({ id: item.id, available: checked })}
                    className="scale-75"
                    disabled={toggleAvailabilityMutation.isPending}
                  />
                  <span className={`text-xs font-medium ${item.available ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {item.available ? "In Stock" : "Unavailable"}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 bg-muted/30 px-2 py-1 rounded-md border border-border/50">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">Limit:</span>
                    <Input
                      type="number"
                      defaultValue={item.dailyLimit}
                      onBlur={(e) => {
                        const newVal = parseInt(e.target.value) || 0;
                        if (newVal !== item.dailyLimit) {
                          updateMutation.mutate({ id: item.id, data: { dailyLimit: newVal } });
                        }
                      }}
                      className="h-6 w-12 text-[11px] px-1 bg-background"
                    />
                  </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(item)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive/90 hover:bg-destructive/10"
                    onClick={() => {
                      if (confirm("Are you sure you want to delete this item?")) {
                        deleteMutation.mutate(item.id);
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ))}
      </div>
    </div>
  );
};

export default MenuTab;