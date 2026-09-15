import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Plus, Minus, Search, ShoppingCart, Package2, History, Truck, CheckCircle2, ChevronRight, Filter, Trash2, Loader2 } from "lucide-react";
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
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { usePartner } from "@/context/PartnerContext";

interface Product {
    id: string;
    name: string;
    category: string;
    description: string;
    price: number;
    unit: string;
    minOrderQty: number;
    inStock: boolean;
    image?: string;
}

interface CartItem {
    productId: string;
    product: Product;
    quantity: number;
}

interface Order {
    id: string;
    orderNumber: string;
    createdAt: string; // items are JSON in DB, needs careful handling if strict typing
    items: any[];
    total: number;
    status: "Pending" | "Confirmed" | "Shipped" | "Delivered" | "Cancelled";
    updatedAt?: string;
}

const InventoryTab = () => {
    const queryClient = useQueryClient();
    const { user } = usePartner();
    const [categoryFilter, setCategoryFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [cart, setCart] = useState<CartItem[]>([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [viewMode, setViewMode] = useState<"categories" | "products">("categories");
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

    // --- FETCH DATA ---
    const { data: products = [], isLoading: isLoadingProducts } = useQuery({
        queryKey: ['supplyProducts'],
        queryFn: async () => {
            const response = await apiFetch('/inventory/items');
            // Handle both array response and { data: ... } response format
            return Array.isArray(response) ? response : (response.data || []);
        }
    });

    const { data: orders = [], isLoading: isLoadingOrders } = useQuery({
        queryKey: ['partnerSupplyOrders', user?.outletId],
        queryFn: async () => {
            if (!user?.outletId) return [];
            const response = await apiFetch(`/inventory/orders/partner/${user.outletId}`);
            return Array.isArray(response) ? response : (response.data || []);
        },
        enabled: !!user?.outletId,
        refetchInterval: 15000 // Poll every 15s for status updates
    });

    // --- MUTATION ---
    const placeOrderMutation = useMutation({
        mutationFn: (data: any) => apiFetch('/inventory/orders', { method: 'POST', data }),
        onSuccess: async (response) => {
            const orderData = response?.data || response;
            const orderId = orderData.id;
            
            try {
                // 1. Create Razorpay Order
                const paymentResponse = await apiFetch('/payments/create-supply-order', {
                    method: 'POST',
                    data: { supplyOrderId: orderId }
                });

                if (!paymentResponse.success) {
                    throw new Error(paymentResponse.message || 'Failed to initialize payment');
                }

                const { razorpayOrderId, keyId, amount, currency } = paymentResponse.data;

                // 2. Open Razorpay Checkout
                const options = {
                    key: keyId,
                    amount: amount,
                    currency: currency,
                    name: "Zordr Supplies",
                    description: `Supply Order #${orderData.orderNumber}`,
                    order_id: razorpayOrderId,
                    handler: async function (response: any) {
                        try {
                            // 3. Verify Payment
                            const verifyRes = await apiFetch('/payments/verify-supply-order', {
                                method: 'POST',
                                data: {
                                    razorpay_order_id: response.razorpay_order_id,
                                    razorpay_payment_id: response.razorpay_payment_id,
                                    razorpay_signature: response.razorpay_signature,
                                    supplyOrderId: orderId
                                }
                            });

                            if (verifyRes.success) {
                                toast.success(`Payment successful! Order #${orderData.orderNumber} confirmed.`);
                                queryClient.invalidateQueries({ queryKey: ['partnerSupplyOrders'] });
                                setCart([]);
                                setIsCartOpen(false);
                            } else {
                                toast.error("Payment verification failed");
                            }
                        } catch (err: any) {
                            toast.error(err.message || "Verification failed");
                        }
                    },
                    prefill: {
                        name: user?.name,
                        email: user?.email,
                        contact: user?.phone
                    },
                    theme: {
                        color: "#F97316"
                    },
                    modal: {
                        ondismiss: function() {
                            toast.error("Payment cancelled");
                        }
                    }
                };

                const rzp = new (window as any).Razorpay(options);
                rzp.open();

            } catch (err: any) {
                toast.error(err.message || "Payment initialization failed");
            }
        },
        onError: (err: any) => toast.error(err.message || "Failed to place order")
    });

    // Filter products
    const filteredProducts = products.filter((product: Product) => {
        const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
        const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            product.description.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    // Extract unique categories
    const categories = Array.from(new Set(products.map((p: Product) => p.category)))
        .map(catName => {
            const firstProdInCat = products.find((p: Product) => p.category === catName);
            const count = products.filter((p: Product) => p.category === catName).length;
            return {
                name: catName,
                image: firstProdInCat?.image,
                count
            };
        });

    const handleCategoryClick = (categoryName: string) => {
        setCategoryFilter(categoryName);
        setViewMode("products");
    };

    const handleBackToCategories = () => {
        setCategoryFilter("all");
        setViewMode("categories");
        setSearchQuery("");
    };

    // Cart functions
    const addToCart = (product: Product) => {
        const minQty = product.minOrderQty || 1;
        setCart([...cart, { productId: product.id, product, quantity: minQty }]);
        toast.success(`${product.name} added to cart`);
    };

    const buyNow = (product: Product) => {
        const existingItem = cart.find(item => item.productId === product.id);
        if (!existingItem) {
            setCart([...cart, { productId: product.id, product, quantity: product.minOrderQty }]);
        }
        setIsCartOpen(true);
    };

    const removeFromCart = (productId: string) => {
        setCart(cart.filter(item => item.productId !== productId));
        toast.success("Item removed from cart");
    };

    const updateQuantity = (productId: string, quantity: number) => {
        if (quantity <= 0) {
            removeFromCart(productId);
        } else {
            setCart(cart.map(item =>
                item.productId === productId ? { ...item, quantity } : item
            ));
        }
    };

    const getCartTotal = () => {
        const subtotal = cart.reduce((total, item) => total + (item.product.price * item.quantity), 0);
        const cutleryCharge = cart.reduce((total, item) => {
            // Add 18% charge for cutlery items
            if (item.product.category === "Cutlery & Disposables") {
                return total + (item.product.price * item.quantity * 0.18);
            }
            return total;
        }, 0);
        return { subtotal, cutleryCharge, total: subtotal + cutleryCharge };
    };

    const handlePlaceOrder = () => {
        if (cart.length === 0) {
            toast.error("Cart is empty");
            return;
        }

        const orderPayload = {
            outletId: user?.outletId,
            items: cart
        };

        placeOrderMutation.mutate(orderPayload);
    };

    const getStatusBadge = (status: string) => {
        const variants: Record<string, { label: string; className: string }> = {
            Pending: { label: "Pending", className: "bg-orange-500/10 text-orange-600 border-orange-200" },
            Confirmed: { label: "Confirmed", className: "bg-blue-500/10 text-blue-600 border-blue-200" },
            Shipped: { label: "Shipped", className: "bg-purple-500/10 text-purple-600 border-purple-200" },
            Delivered: { label: "Delivered", className: "bg-green-500/10 text-green-600 border-green-200" },
            Cancelled: { label: "Cancelled", className: "bg-red-500/10 text-red-600 border-red-200" }
        };
        return variants[status] || variants['Pending'];
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Order Supplies</h2>
                    <p className="text-muted-foreground">Order cutlery and disposables from Zordr</p>
                </div>
                <Button onClick={() => setIsCartOpen(true)} className="relative">
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Cart
                    {cart.length > 0 && (
                        <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center">
                            {cart.length}
                        </Badge>
                    )}
                </Button>
            </div>

            <Tabs defaultValue="products" className="space-y-6">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="products" className="gap-2">
                        <Package2 className="h-4 w-4" />
                        Browse Products
                    </TabsTrigger>
                    <TabsTrigger value="orders" className="gap-2">
                        <History className="h-4 w-4" />
                        Order History
                    </TabsTrigger>
                </TabsList>

                {/* PRODUCTS TAB */}
                <TabsContent value="products" className="space-y-6">
                    {/* Filters */}
                    <div className="flex flex-col sm:flex-row gap-3 items-center">
                        {viewMode === "products" && categoryFilter !== "all" && !searchQuery && (
                            <Button variant="ghost" size="sm" onClick={handleBackToCategories} className="shrink-0">
                                <ChevronRight className="h-4 w-4 mr-1 rotate-180" />
                                All Categories
                            </Button>
                        )}
                        <div className="relative flex-1 w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search products..."
                                className="pl-10"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    if (e.target.value && viewMode === "categories") {
                                        setViewMode("products");
                                    } else if (!e.target.value && categoryFilter === "all") {
                                        setViewMode("categories");
                                    }
                                }}
                            />
                        </div>
                        <Select
                            value={categoryFilter}
                            onValueChange={(val) => {
                                setCategoryFilter(val);
                                setViewMode(val === "all" && !searchQuery ? "categories" : "products");
                            }}
                        >
                            <SelectTrigger className="w-full sm:w-48">
                                <Filter className="h-4 w-4 mr-2" />
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Categories</SelectItem>
                                {categories.map(cat => (
                                    <SelectItem key={cat.name} value={cat.name}>{cat.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Dynamic View: Categories or Products */}
                    {isLoadingProducts ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : viewMode === "categories" && !searchQuery ? (
                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {categories.map((category) => (
                                <Card
                                    key={category.name}
                                    className="overflow-hidden group cursor-pointer hover:shadow-xl transition-all border-none bg-accent/5"
                                    onClick={() => handleCategoryClick(category.name)}
                                >
                                    <div className="aspect-[16/9] w-full relative overflow-hidden bg-white">
                                        {category.image ? (
                                            <img
                                                src={category.image}
                                                alt={category.name}
                                                className="w-full h-full object-contain p-6 transition-transform duration-500 group-hover:scale-110"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-muted">
                                                <Package2 className="h-12 w-12 text-muted-foreground/20" />
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-6">
                                            <div>
                                                <h3 className="text-xl font-bold text-white">{category.name}</h3>
                                                <p className="text-white/80 text-sm">{category.count} Products</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="p-4 flex justify-between items-center bg-card">
                                        <span className="text-sm font-medium">Browse Collection</span>
                                        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                                    </div>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {categoryFilter !== "all" && (
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold flex items-center gap-2">
                                        <Badge variant="outline" className="px-3 py-1 bg-primary/5 text-primary border-primary/20">
                                            {categoryFilter}
                                        </Badge>
                                        <span className="text-muted-foreground text-sm font-normal">
                                            {filteredProducts.length} items found
                                        </span>
                                    </h3>
                                </div>
                            )}
                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                {filteredProducts.map((product) => (
                                    <Card
                                        key={product.id}
                                        className={`overflow-hidden transition-all duration-300 ease-in-out hover:shadow-2xl hover:-translate-y-1 group flex flex-col h-full relative ${
                                            cart.some(item => item.productId === product.id) 
                                            ? 'ring-2 ring-primary border-primary bg-primary/5' 
                                            : ''
                                        }`}
                                    >
                                        {/* In Cart Badge */}
                                        {cart.some(item => item.productId === product.id) && (
                                            <div className="absolute top-2 right-2 z-10">
                                                <Badge className="bg-primary text-white flex items-center gap-1 shadow-lg">
                                                    <Plus className="h-3 w-3 rotate-45" />
                                                    In Cart
                                                </Badge>
                                            </div>
                                        )}

                                        {/* Product Image */}
                                        {product.image && (
                                            <div className="aspect-[4/3] w-full bg-white overflow-hidden relative border-b">
                                                <img
                                                    src={product.image}
                                                    alt={product.name}
                                                    className="w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-105"
                                                />
                                                {!product.inStock && (
                                                    <div className="absolute inset-0 bg-background/60 backdrop-blur-[2px] flex items-center justify-center">
                                                        <Badge variant="destructive" className="px-3 py-1">OUT OF STOCK</Badge>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="p-4 space-y-3 flex-1 flex flex-col">
                                            <div className="flex justify-between items-start gap-2">
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="font-semibold text-base truncate group-hover:text-primary transition-colors">{product.name}</h4>
                                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1 min-h-[2rem]">{product.description}</p>
                                                </div>
                                            </div>

                                            <div className="flex-1 space-y-3 flex flex-col pt-2">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <span className="text-lg font-bold text-primary">₹{product.price}</span>
                                                        <span className="text-[10px] text-muted-foreground ml-1">/ {product.unit}</span>
                                                    </div>
                                                    <p className="text-[10px] font-medium px-2 py-0.5 bg-muted rounded">
                                                        Min: {product.minOrderQty}
                                                    </p>
                                                </div>

                                                <div className="pt-2">
                                                    {cart.find(item => item.productId === product.id) ? (
                                                        <div className="flex items-center justify-between gap-2 bg-accent/50 p-1.5 rounded-lg border">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8 hover:bg-white hover:text-primary transition-colors"
                                                                onClick={() => {
                                                                    const item = cart.find(i => i.productId === product.id);
                                                                    if (item) updateQuantity(product.id, item.quantity - 1);
                                                                }}
                                                            >
                                                                <Minus className="h-3 w-3" />
                                                            </Button>
                                                            <span className="font-bold text-sm">
                                                                {cart.find(i => i.productId === product.id)?.quantity}
                                                            </span>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8 hover:bg-white hover:text-primary transition-colors"
                                                                onClick={() => {
                                                                    const item = cart.find(i => i.productId === product.id);
                                                                    if (item) updateQuantity(product.id, item.quantity + 1);
                                                                }}
                                                            >
                                                                <Plus className="h-3 w-3" />
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <Button 
                                                            className="w-full text-xs font-semibold" 
                                                            size="sm"
                                                            disabled={!product.inStock}
                                                            onClick={() => addToCart(product)}
                                                        >
                                                            Add to Cart
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    )}

                    {!isLoadingProducts && filteredProducts.length === 0 && (
                        <Card className="p-12 text-center border-dashed">
                            <Package2 className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                            <h3 className="font-semibold text-lg mb-2">No Products Found</h3>
                            <p className="text-sm text-muted-foreground">Try adjusting your search or filters</p>
                        </Card>
                    )}
                </TabsContent>

                {/* ORDER HISTORY TAB */}
                <TabsContent value="orders" className="space-y-4">
                    {isLoadingOrders ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : orders.map((order: Order) => (
                        <Card key={order.id} className="p-4">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-primary/10 rounded-lg">
                                        <Package2 className="h-5 w-5 text-primary" />
                                    </div>
                                    <div>
                                        <h4 className="font-semibold">{order.orderNumber}</h4>
                                        <p className="text-xs text-muted-foreground">Placed on {new Date(order.createdAt).toLocaleDateString()}</p>
                                    </div>
                                </div>
                                <Badge className={getStatusBadge(order.status).className}>
                                    {getStatusBadge(order.status).label}
                                </Badge>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t">
                                <div>
                                    <p className="text-sm text-muted-foreground">Total (₹{order.total})</p>
                                    <p className="text-sm font-medium">
                                        {/* Handle items display safely */}
                                        {Array.isArray(order.items)
                                            ? `${order.items.length} items`
                                            : 'Items info unavailable'
                                        }
                                    </p>
                                </div>
                                {order.status === 'Delivered' && order.updatedAt && (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Truck className="h-4 w-4" />
                                        Delivered on {new Date(order.updatedAt).toLocaleDateString()}
                                    </div>
                                )}
                                <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => setSelectedOrder(order)}
                                >
                                    View Details
                                    <ChevronRight className="h-4 w-4 ml-1" />
                                </Button>
                             </div>
                        </Card>
                    ))}

                    {!isLoadingOrders && orders.length === 0 && (
                        <Card className="p-12 text-center border-dashed">
                            <History className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                            <h3 className="font-semibold text-lg mb-2">No Orders Yet</h3>
                            <p className="text-sm text-muted-foreground">Your order history will appear here</p>
                        </Card>
                    )}
                </TabsContent>
            </Tabs>

            {/* Cart Dialog */}
            <Dialog open={isCartOpen} onOpenChange={setIsCartOpen}>
                <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle>Shopping Cart</DialogTitle>
                        <DialogDescription>
                            Review your items before placing the order
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 max-h-[400px] overflow-y-auto">
                        {cart.length === 0 ? (
                            <div className="text-center py-8">
                                <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground/30 mb-2" />
                                <p className="text-muted-foreground">Your cart is empty</p>
                            </div>
                        ) : (
                            cart.map((item) => (
                                    <div className="flex items-center gap-4 p-3 border rounded-lg bg-card shadow-sm">
                                        <div className="flex-1">
                                            <h4 className="font-semibold text-sm">{item.product.name}</h4>
                                            <p className="text-[10px] text-muted-foreground mt-0.5">{item.product.unit}</p>
                                        </div>

                                        <div className="flex items-center gap-4">
                                            <div className="flex flex-col items-end">
                                                <span className="text-xs font-medium text-muted-foreground">Qty: {item.quantity}</span>
                                                <span className="text-sm font-bold">₹{(item.product.price * item.quantity).toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>
                            ))
                        )}
                    </div>

                    {cart.length > 0 && (
                        <>
                            <Separator />
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-muted-foreground">Subtotal</span>
                                    <span className="font-medium">₹{getCartTotal().subtotal.toFixed(2)}</span>
                                </div>
                                {getCartTotal().cutleryCharge > 0 && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm text-muted-foreground">GST (18%)</span>
                                        <span className="font-medium text-primary">₹{getCartTotal().cutleryCharge.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-muted-foreground">Delivery</span>
                                    <span className="text-sm">FREE</span>
                                </div>
                                <Separator />
                                <div className="flex justify-between items-center">
                                    <span className="font-semibold">Total</span>
                                    <span className="font-bold text-lg">₹{getCartTotal().total.toFixed(2)}</span>
                                </div>
                            </div>
                        </>
                    )}

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsCartOpen(false)}>
                            Continue Shopping
                        </Button>
                        <Button onClick={handlePlaceOrder} disabled={cart.length === 0 || placeOrderMutation.isPending}>
                            {placeOrderMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                            Place Order
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Order Details Dialog */}
            <Dialog open={!!selectedOrder} onOpenChange={(open) => !open && setSelectedOrder(null)}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <div className="flex justify-between items-start">
                            <div>
                                <DialogTitle className="text-xl">Supply Order Details</DialogTitle>
                                <DialogDescription className="mt-1">
                                    Full summary for #{selectedOrder?.orderNumber}
                                </DialogDescription>
                            </div>
                            {selectedOrder && (
                                <Badge className={getStatusBadge(selectedOrder.status).className}>
                                    {getStatusBadge(selectedOrder.status).label}
                                </Badge>
                            )}
                        </div>
                    </DialogHeader>

                    {selectedOrder && (
                        <div className="space-y-6">
                            <div className="space-y-3">
                                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Items Ordered</h4>
                                <div className="space-y-2 max-h-[250px] overflow-y-auto pr-2">
                                    {selectedOrder.items.map((item: any, idx: number) => {
                                        const price = item.price || item.product?.price || 0;
                                        return (
                                            <div key={idx} className="flex justify-between items-center p-3 rounded-lg bg-accent/30 border">
                                                <div>
                                                    <p className="font-medium text-sm">{item.product?.name || item.name || 'Unknown Item'}</p>
                                                    <p className="text-[10px] text-muted-foreground">Qty: {item.quantity}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-bold text-sm">₹{(price * item.quantity).toFixed(2)}</p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <Separator />

                            <div className="space-y-3">
                                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Payment Summary</h4>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">Subtotal</span>
                                        <span className="font-medium">₹{(selectedOrder.total / 1.18).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">GST (18%)</span>
                                        <span className="font-medium">₹{(selectedOrder.total - (selectedOrder.total / 1.18)).toFixed(2)}</span>
                                    </div>
                                    <Separator className="my-1" />
                                    <div className="flex justify-between items-center">
                                        <span className="font-bold">Total Amount Paid</span>
                                        <span className="text-lg font-bold text-primary">₹{selectedOrder.total.toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-primary/5 p-4 rounded-xl border border-primary/10">
                                <div className="flex gap-3">
                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                        <Truck className="h-5 w-5 text-primary" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-primary uppercase">Delivery Status</p>
                                        <p className="text-sm font-medium mt-0.5">
                                            {selectedOrder.status === 'Delivered' 
                                                ? `Successfully delivered on ${new Date(selectedOrder.updatedAt || '').toLocaleDateString()}`
                                                : `Your order is currently ${selectedOrder.status.toLowerCase()}.`
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <DialogFooter>
                        <Button className="w-full" onClick={() => setSelectedOrder(null)}>
                            Close Details
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default InventoryTab;
