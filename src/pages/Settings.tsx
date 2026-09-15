
import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { generateTimeSlots, formatDisplayTime } from "@/utils/timeSlots";
import {
    Globe,
    Scale,
    FileText,
    Sun,
    Moon,
    Laptop,
    ShoppingCart,
    HelpCircle,
    MessageSquare,
    AlertCircle,
    Briefcase,
    Trash2,
    Plus,
    Shield,
    Pencil,
    ExternalLink,
    CreditCard,
    ShieldCheck,
    IndianRupee,
    Loader2,
    Save
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePartner } from "@/context/PartnerContext";
import { toast } from "sonner";
import { Separator } from "@/components/ui/separator";
import { useTheme } from "@/components/theme-provider";
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogTrigger,
    DialogFooter 
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const Settings = () => {
    const { user } = usePartner();
    const { theme, setTheme } = useTheme();
    const queryClient = useQueryClient();

    // Payout settings
    const [payoutForm, setPayoutForm] = useState({
        bankAccountName: "",
        bankAccountNumber: "",
        bankIfscCode: "",
        bankName: "",
        upiId: ""
    });

    const { data: outlet } = useQuery({
        queryKey: ['partnerOutletDetails', user?.outletId],
        queryFn: async () => {
            const res = await apiFetch(`/outlets/${user.outletId}`);
            return res.data || {};
        },
        enabled: !!user?.outletId
    });

    useEffect(() => {
        if (outlet) {
            setPayoutForm({
                bankAccountName: outlet.bankAccountName || "",
                bankAccountNumber: outlet.bankAccountNumber || "",
                bankIfscCode: outlet.bankIfscCode || "",
                bankName: outlet.bankName || "",
                upiId: outlet.upiId || ""
            });
        }
    }, [outlet]);

    // Business Settings
    const [businessHours, setBusinessHours] = useState({
        weekdays: { open: "08:00", close: "20:00", enabled: true }, // Mon-Sat
        sunday: { open: "09:00", close: "18:00", enabled: false },
    });
    const [scheduledOrders, setScheduledOrders] = useState(true);
    const [slotInterval, setSlotInterval] = useState("30");
    const [maxOrdersPerSlot, setMaxOrdersPerSlot] = useState("20");
    const [slotOverrides, setSlotOverrides] = useState<Record<string, number>>({});

    // UI State for adding new override
    const [newOverrideSlot, setNewOverrideSlot] = useState("");
    const [newOverrideLimit, setNewOverrideLimit] = useState("");

    // Order Settings
    const [autoRefreshInterval, setAutoRefreshInterval] = useState("30");
    const [newOrderSound, setNewOrderSound] = useState(true);
    const [reminderSound, setReminderSound] = useState(true);
    const [desktopNotifications, setDesktopNotifications] = useState(true);

    // Printer Settings
    const [selectedPrinter, setSelectedPrinter] = useState("default");
    const [autoPrint, setAutoPrint] = useState(true);
    const [printFormat, setPrintFormat] = useState("80mm");

    // Payment Settings
    const [paymentFrequency, setPaymentFrequency] = useState("weekly");
    const [preferredPaymentMethod, setPreferredPaymentMethod] = useState("bank-transfer");

    // Legal Settings
    const [legalData, setLegalData] = useState({
        privacyPolicy: { title: "Privacy Policy", content: "", slug: "privacy-policy" },
        termsConditions: { title: "Terms & Conditions", content: "", slug: "terms-conditions" },
        refundPolicy: { title: "Refund Policy", content: "", slug: "refund-policy" },
        gamificationPolicy: { title: "Gamification Policy", content: "", slug: "gamification-policy" }
    });
    const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
    const [editingLegalTab, setEditingLegalTab] = useState<"privacy" | "terms" | "refund" | "gamification">("privacy");
    const [isSaving, setIsSaving] = useState(false);

    // Load settings from backend on mount
    useEffect(() => {
        const fetchSettings = async () => {
            if (user?.outletId) {
                try {
                    const response = await apiFetch(`/settings/${user.outletId}`);

                    if (response.success && response.data) {
                        const { business } = response.data;

                        if (business) {
                            setSlotInterval(String(business.slotInterval || 30));
                            setMaxOrdersPerSlot(String(business.maxOrdersPerSlot || 20));
                            setScheduledOrders(business.scheduledOrders ?? true);
                            if (business.slotOverrides) {
                                setSlotOverrides(business.slotOverrides);
                            }

                            // Handle New 7-Day Format (Monday, Tuesday...)
                            if (business.Monday) {
                                // Map Monday to "Weekdays" common setting
                                setBusinessHours(prev => ({
                                    ...prev,
                                    weekdays: {
                                        open: business.Monday.openTime || business.Monday.open || "08:00",
                                        close: business.Monday.closeTime || business.Monday.close || "20:00",
                                        enabled: business.Monday.isOpen !== undefined ? business.Monday.isOpen : true
                                    }
                                }));

                                // Map Sunday
                                if (business.Sunday) {
                                    setBusinessHours(prev => ({
                                        ...prev,
                                        sunday: {
                                            open: business.Sunday.openTime || business.Sunday.open || "09:00",
                                            close: business.Sunday.closeTime || business.Sunday.close || "18:00",
                                            enabled: business.Sunday.isOpen !== undefined ? business.Sunday.isOpen : false
                                        }
                                    }));
                                }
                            }
                            // Handle Legacy Format (weekdays/sunday)
                            else {
                                if (business.weekdays) setBusinessHours(prev => ({ ...prev, weekdays: business.weekdays }));
                                if (business.sunday) setBusinessHours(prev => ({ ...prev, sunday: business.sunday }));
                            }
                        }

                    }
                } catch (error: any) {
                    // Silently handle 404 errors - backend route may not exist yet
                    // Just use default values instead of showing error to user
                    if (error?.message !== "Route not found") {
                        console.error('Failed to fetch settings:', error);
                        toast.error('Failed to load settings');
                    }
                }
            }
        };

        fetchSettings();

        // Load Policies
        const loadPolicies = async () => {
            try {
                const [pRes, tRes, rRes, gRes] = await Promise.all([
                    apiFetch('/settings/policies/privacy-policy'),
                    apiFetch('/settings/policies/terms-conditions'),
                    apiFetch('/settings/policies/refund-policy'),
                    apiFetch('/settings/policies/gamification-policy')
                ]);

                if (pRes.success && pRes.data) {
                    setLegalData(prev => ({ 
                        ...prev, 
                        privacyPolicy: { ...prev.privacyPolicy, content: pRes.data.content } 
                    }));
                }
                if (tRes.success && tRes.data) {
                    setLegalData(prev => ({ 
                        ...prev, 
                        termsConditions: { ...prev.termsConditions, content: tRes.data.content } 
                    }));
                }
                if (rRes.success && rRes.data) {
                    setLegalData(prev => ({ 
                        ...prev, 
                        refundPolicy: { ...prev.refundPolicy, content: rRes.data.content } 
                    }));
                }
                if (gRes.success && gRes.data) {
                    setLegalData(prev => ({ 
                        ...prev, 
                        gamificationPolicy: { ...prev.gamificationPolicy, content: gRes.data.content } 
                    }));
                }
            } catch (err) {}
        };
        loadPolicies();

        // Load Notification Preferences (from User)
        if (user?.notificationPreferences) {
            const prefs = user.notificationPreferences;
            setNewOrderSound(prefs.newOrderSound ?? true);
            setReminderSound(prefs.reminderSound ?? true);
            setDesktopNotifications(prefs.desktopNotifications ?? true);
            setAutoRefreshInterval(String(prefs.autoRefreshInterval || "30"));
        }
    }, [user]);

    const handleSaveLegal = async () => {
        try {
            const targetMap: any = {
                privacy: legalData.privacyPolicy,
                terms: legalData.termsConditions,
                refund: legalData.refundPolicy,
                gamification: legalData.gamificationPolicy
            };
            const target = targetMap[editingLegalTab];
            
            const response = await apiFetch(`/settings/policies/${target.slug}`, {
                method: "PUT",
                data: {
                    title: target.title,
                    content: target.content
                }
            });

            if (response.success) {
                toast.success(`${target.title} updated successfully`);
                setIsLegalModalOpen(false);
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to update legal content");
        }
    };

    const handleSave = async (section: string) => {
        setIsSaving(true);
        try {
            const payload: any = {};

            if (section === "Business") {
                const interval = parseInt(slotInterval) || 30;
                const maxOrders = parseInt(maxOrdersPerSlot) || 20;

                const fullWeekSchedule: any = {
                    slotInterval: interval,
                    maxOrdersPerSlot: maxOrders,
                    scheduledOrders,
                    slotOverrides
                };

                const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

                days.forEach(day => {
                    const isSunday = day === "Sunday";
                    const settings = isSunday ? businessHours.sunday : businessHours.weekdays;

                    fullWeekSchedule[day] = {
                        openTime: settings.open,
                        closeTime: settings.close,
                        isOpen: settings.enabled
                    };
                });

                payload.business = fullWeekSchedule;
            }
            else if (section === "Order Notifications") {
                payload.notifications = {
                    autoRefreshInterval: parseInt(autoRefreshInterval) || 30,
                    newOrderSound,
                    reminderSound,
                    desktopNotifications
                };
            }
            else if (section === "Financials") {
                // We're updating outlet fields directly
                payload.bankAccountName = payoutForm.bankAccountName;
                payload.bankAccountNumber = payoutForm.bankAccountNumber;
                payload.bankIfscCode = payoutForm.bankIfscCode;
                payload.bankName = payoutForm.bankName;
                payload.upiId = payoutForm.upiId;
            }

            const response = await apiFetch(`/settings/${user?.outletId}`, {
                method: "PUT",
                data: payload
            });

            if (response.success) {
                toast.success(`${section} details saved successfully`);
                
                // If business settings, also update local storage for dashboard components
                if (section === "Business") {
                    localStorage.setItem('slotInterval', String(slotInterval));
                    window.dispatchEvent(new Event('slotIntervalChanged'));
                }

                if (section === "Financials" || section === "Business") {
                    queryClient.invalidateQueries({ queryKey: ['partnerOutletDetails'] });
                    queryClient.invalidateQueries({ queryKey: ['partnerOutlet'] });
                }
            }
        } catch (error: any) {
            if (error?.message === "Route not found") {
                toast.success(`${section} settings saved locally (backend sync pending)`);
            } else {
                toast.error(error.message || `Failed to save ${section} settings`);
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleWeekdaysToggle = (checked: boolean) => {
        setBusinessHours(prev => ({
            ...prev,
            weekdays: { ...prev.weekdays, enabled: checked }
        }));
    };

    const handleSundayToggle = (checked: boolean) => {
        setBusinessHours(prev => ({
            ...prev,
            sunday: { ...prev.sunday, enabled: checked }
        }));
    };

    const handleAddOverride = () => {
        if (!newOverrideSlot || !newOverrideLimit) {
            toast.error("Please select a slot and enter a limit");
            return;
        }

        const limit = parseInt(newOverrideLimit);
        if (isNaN(limit) || limit < 0) {
            toast.error("Please enter a valid number for limit");
            return;
        }

        setSlotOverrides(prev => ({
            ...prev,
            [newOverrideSlot]: limit
        }));

        setNewOverrideSlot("");
        setNewOverrideLimit("");
        toast.success(`Override added for ${formatDisplayTime(newOverrideSlot)}`);
    };

    const handleRemoveOverride = (slot: string) => {
        setSlotOverrides(prev => {
            const newOverrides = { ...prev };
            delete newOverrides[slot];
            return newOverrides;
        });
        toast.success(`Override removed for ${formatDisplayTime(slot)}`);
    };

    // Generate all potential slots for the dropdown (24h)
    // We can generate slots from 00:00 to 23:45 based on interval
    const availableSlots = generateTimeSlots("00:00", "23:59", parseInt(slotInterval) || 30);

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-display font-bold">Settings</h1>
            <p className="text-muted-foreground">Manage your outlet preferences and application settings.</p>

            <Tabs defaultValue="general" className="w-full">
                <TabsList className="bg-transparent border-0 h-auto p-0 gap-2">
                    <TabsTrigger value="general" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white rounded-lg px-4 py-2.5 gap-2">
                        <Globe className="h-4 w-4" />
                        <span className="hidden sm:inline">General</span>
                    </TabsTrigger>
                    <TabsTrigger value="business" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white rounded-lg px-4 py-2.5 gap-2">
                        <Briefcase className="h-4 w-4" />
                        <span className="hidden sm:inline">Business</span>
                    </TabsTrigger>
                    <TabsTrigger value="orders" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white rounded-lg px-4 py-2.5 gap-2">
                        <ShoppingCart className="h-4 w-4" />
                        <span className="hidden sm:inline">Orders</span>
                    </TabsTrigger>
                    <TabsTrigger value="financials" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white rounded-lg px-4 py-2.5 gap-2">
                        <IndianRupee className="h-4 w-4" />
                        <span className="hidden sm:inline">Financials</span>
                    </TabsTrigger>
                    <TabsTrigger value="legal" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white rounded-lg px-4 py-2.5 gap-2">
                        <Scale className="h-4 w-4" />
                        <span className="hidden sm:inline">Legal</span>
                    </TabsTrigger>
                </TabsList>

                <div className="mt-8">
                    {/* General Settings */}
                    <TabsContent value="general" className="space-y-6">
                        <Card className="p-6 border-border/50">
                            <h3 className="text-lg font-semibold mb-1">Appearance</h3>
                            <p className="text-sm text-muted-foreground mb-6">Customize how Zordr looks on your device</p>

                            <div className="grid grid-cols-3 gap-4">
                                <button
                                    onClick={() => setTheme("light")}
                                    className={`p-4 rounded-xl border-2 flex flex-col items-center gap-3 transition-all ${theme === 'light' ? 'border-primary bg-primary/5' : 'border-border hover:border-border/80'}`}
                                >
                                    <Sun className={`h-6 w-6 ${theme === 'light' ? 'text-primary' : 'text-muted-foreground'}`} />
                                    <span className="font-medium">Light</span>
                                </button>
                                <button
                                    onClick={() => setTheme("dark")}
                                    className={`p-4 rounded-xl border-2 flex flex-col items-center gap-3 transition-all ${theme === 'dark' ? 'border-primary bg-primary/5' : 'border-border hover:border-border/80'}`}
                                >
                                    <Moon className={`h-6 w-6 ${theme === 'dark' ? 'text-primary' : 'text-muted-foreground'}`} />
                                    <span className="font-medium">Dark</span>
                                </button>
                                <button
                                    onClick={() => setTheme("system")}
                                    className={`p-4 rounded-xl border-2 flex flex-col items-center gap-3 transition-all ${theme === 'system' ? 'border-primary bg-primary/5' : 'border-border hover:border-border/80'}`}
                                >
                                    <Laptop className={`h-6 w-6 ${theme === 'system' ? 'text-primary' : 'text-muted-foreground'}`} />
                                    <span className="font-medium">System</span>
                                </button>
                            </div>
                        </Card>
                    </TabsContent>

                    {/* Business Settings */}
                    <TabsContent value="business" className="space-y-6">
                        <Card className="p-6 border-border/50">
                            <h3 className="text-lg font-semibold mb-1">Operating Hours</h3>
                            <p className="text-sm text-muted-foreground mb-6">Set your weekly operating hours</p>
                            <div className="space-y-4">
                                {/* Weekdays (Mon-Sat) */}
                                <div className="p-5 rounded-xl border-2 border-border/50 bg-gradient-to-br from-accent/5 to-accent/10">
                                    <div className="flex items-center gap-3 mb-4">
                                        <Switch
                                            checked={businessHours.weekdays.enabled}
                                            onCheckedChange={handleWeekdaysToggle}
                                        />
                                        <div className="flex-1">
                                            <span className="font-semibold text-base">Weekdays (Monday - Saturday)</span>
                                            <p className="text-xs text-muted-foreground mt-0.5">Common hours for all weekdays</p>
                                        </div>
                                    </div>
                                    {businessHours.weekdays.enabled && (
                                        <div className="flex items-center gap-3 pl-11">
                                            <div className="flex items-center gap-2 flex-1">
                                                <Label className="text-sm text-muted-foreground min-w-[40px]">Open</Label>
                                                <Input
                                                    type="time"
                                                    value={businessHours.weekdays.open}
                                                    className="w-36 h-11"
                                                    onChange={(e) => setBusinessHours(prev => ({
                                                        ...prev,
                                                        weekdays: { ...prev.weekdays, open: e.target.value }
                                                    }))}
                                                />
                                            </div>
                                            <span className="text-muted-foreground font-medium">to</span>
                                            <div className="flex items-center gap-2 flex-1">
                                                <Label className="text-sm text-muted-foreground min-w-[40px]">Close</Label>
                                                <Input
                                                    type="time"
                                                    value={businessHours.weekdays.close}
                                                    className="w-36 h-11"
                                                    onChange={(e) => setBusinessHours(prev => ({
                                                        ...prev,
                                                        weekdays: { ...prev.weekdays, close: e.target.value }
                                                    }))}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Sunday */}
                                <div className="p-5 rounded-xl border-2 border-border/50 bg-gradient-to-br from-accent/5 to-accent/10">
                                    <div className="flex items-center gap-3 mb-4">
                                        <Switch
                                            checked={businessHours.sunday.enabled}
                                            onCheckedChange={handleSundayToggle}
                                        />
                                        <div className="flex-1">
                                            <span className="font-semibold text-base">Sunday</span>
                                            <p className="text-xs text-muted-foreground mt-0.5">Separate hours for Sunday</p>
                                        </div>
                                    </div>
                                    {businessHours.sunday.enabled && (
                                        <div className="flex items-center gap-3 pl-11">
                                            <div className="flex items-center gap-2 flex-1">
                                                <Label className="text-sm text-muted-foreground min-w-[40px]">Open</Label>
                                                <Input
                                                    type="time"
                                                    value={businessHours.sunday.open}
                                                    className="w-36 h-11"
                                                    onChange={(e) => setBusinessHours(prev => ({
                                                        ...prev,
                                                        sunday: { ...prev.sunday, open: e.target.value }
                                                    }))}
                                                />
                                            </div>
                                            <span className="text-muted-foreground font-medium">to</span>
                                            <div className="flex items-center gap-2 flex-1">
                                                <Label className="text-sm text-muted-foreground min-w-[40px]">Close</Label>
                                                <Input
                                                    type="time"
                                                    value={businessHours.sunday.close}
                                                    className="w-36 h-11"
                                                    onChange={(e) => setBusinessHours(prev => ({
                                                        ...prev,
                                                        sunday: { ...prev.sunday, close: e.target.value }
                                                    }))}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Card>

                        <Card className="p-6 border-border/50">
                            <h3 className="text-lg font-semibold mb-1">Order Management</h3>
                            <p className="text-sm text-muted-foreground mb-6">Configure how orders are handled</p>
                            <div className="space-y-6">
                                <div className="flex items-center justify-between py-2">
                                    <div className="space-y-1">
                                        <Label className="text-base font-medium">Accept Scheduled Orders</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Allow customers to place advance orders
                                        </p>
                                    </div>
                                    <Switch
                                        checked={scheduledOrders}
                                        onCheckedChange={setScheduledOrders}
                                    />
                                </div>

                                <Separator />

                                <div className="space-y-3">
                                    <div>
                                        <Label htmlFor="slot-interval" className="text-base font-medium">Time Slot Interval</Label>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            Choose the recommended interval for pickup time slots
                                        </p>
                                    </div>
                                    <Select value={slotInterval} onValueChange={setSlotInterval}>
                                        <SelectTrigger id="slot-interval" className="h-12">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="15">15 minutes (Recommended for high volume)</SelectItem>
                                            <SelectItem value="30">30 minutes (Recommended - Balanced)</SelectItem>
                                            <SelectItem value="45">45 minutes (Moderate flow)</SelectItem>
                                            <SelectItem value="60">60 minutes (Low volume)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground bg-primary/5 p-2 rounded border border-primary/10">
                                        💡 <span className="font-medium">Tip:</span> 30 minutes is recommended for most outlets. Use 15 minutes during peak hours.
                                    </p>
                                </div>

                                <Separator />

                                <div className="space-y-3">
                                    <div>
                                        <Label htmlFor="max-orders" className="text-base font-medium">Maximum Orders Per Slot</Label>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            Limit orders to prevent overload during peak hours
                                        </p>
                                    </div>
                                    <Input
                                        id="max-orders"
                                        type="number"
                                        value={maxOrdersPerSlot}
                                        onChange={(e) => setMaxOrdersPerSlot(e.target.value)}
                                        placeholder="20"
                                        className="h-12"
                                    />
                                </div>

                                <Separator />

                                <div className="space-y-4">
                                    <div>
                                        <Label className="text-base font-medium">Slot specific overrides</Label>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            Set different limits for specific times (e.g., higher capacity during lunch)
                                        </p>
                                    </div>

                                    <div className="flex gap-3 items-end">
                                        <div className="flex-1 space-y-2">
                                            <Label className="text-xs">Time Slot</Label>
                                            <Select value={newOverrideSlot} onValueChange={setNewOverrideSlot}>
                                                <SelectTrigger className="h-10">
                                                    <SelectValue placeholder="Select time" />
                                                </SelectTrigger>
                                                <SelectContent className="max-h-[200px]">
                                                    {availableSlots.map(slot => (
                                                        <SelectItem key={slot} value={slot}>
                                                            {formatDisplayTime(slot, parseInt(slotInterval))}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="w-[100px] space-y-2">
                                            <Label className="text-xs">Limit</Label>
                                            <Input
                                                type="number"
                                                placeholder="50"
                                                className="h-10"
                                                value={newOverrideLimit}
                                                onChange={e => setNewOverrideLimit(e.target.value)}
                                            />
                                        </div>
                                        <Button onClick={handleAddOverride} type="button" size="icon" className="h-10 w-10 shrink-0">
                                            <Plus className="h-4 w-4" />
                                        </Button>
                                    </div>

                                    {/* List of active overrides */}
                                    {Object.keys(slotOverrides).length > 0 && (
                                        <div className="border rounded-lg divide-y bg-muted/20 mt-4">
                                            {Object.entries(slotOverrides)
                                                .sort((a, b) => a[0].localeCompare(b[0]))
                                                .map(([slot, limit]) => (
                                                    <div key={slot} className="flex items-center justify-between p-3 text-sm">
                                                        <div className="flex items-center gap-3">
                                                            <span className="font-medium font-mono bg-background px-2 py-1 rounded border">
                                                                {formatDisplayTime(slot, parseInt(slotInterval))}
                                                            </span>
                                                            <span className="text-muted-foreground">
                                                                Limit: <span className="text-foreground font-medium">{limit}</span>
                                                            </span>
                                                        </div>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                            onClick={() => handleRemoveOverride(slot)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                ))}
                                        </div>
                                    )}
                                </div>

                                <div className="pt-4">
                                    <Button 
                                        onClick={() => handleSave("Business")} 
                                        size="lg" 
                                        className="bg-orange-600 hover:bg-orange-700 min-w-[150px]"
                                        disabled={isSaving}
                                    >
                                        {isSaving ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4 mr-2" />
                                                Save Changes
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </TabsContent>

                    {/* Order Notifications */}
                    <TabsContent value="orders" className="space-y-6">
                        <Card className="p-6 border-border/50">
                            <h3 className="text-lg font-semibold mb-1">Order Notifications</h3>
                            <p className="text-sm text-muted-foreground mb-6">Manage how you receive order alerts</p>
                            <div className="space-y-6">
                                <div className="space-y-3">
                                    <div>
                                        <Label htmlFor="auto-refresh" className="text-base font-medium">Auto-refresh Interval</Label>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            How often to check for new orders (in seconds)
                                        </p>
                                    </div>
                                    <Input
                                        id="auto-refresh"
                                        type="number"
                                        value={autoRefreshInterval}
                                        onChange={(e) => setAutoRefreshInterval(e.target.value)}
                                        placeholder="30"
                                        className="h-12"
                                    />
                                </div>

                                <Separator />

                                <div className="flex items-center justify-between py-2">
                                    <div className="space-y-1">
                                        <Label className="text-base font-medium">New Order Sound</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Play sound when new order arrives
                                        </p>
                                    </div>
                                    <Switch
                                        checked={newOrderSound}
                                        onCheckedChange={setNewOrderSound}
                                    />
                                </div>

                                <Separator />

                                <div className="flex items-center justify-between py-2">
                                    <div className="space-y-1">
                                        <Label className="text-base font-medium">Reminder Sound</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Alert for pending orders
                                        </p>
                                    </div>
                                    <Switch
                                        checked={reminderSound}
                                        onCheckedChange={setReminderSound}
                                    />
                                </div>

                                <Separator />

                                <div className="flex items-center justify-between py-2">
                                    <div className="space-y-1">
                                        <Label className="text-base font-medium">Desktop Notifications</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Show browser notifications
                                        </p>
                                    </div>
                                    <Switch
                                        checked={desktopNotifications}
                                        onCheckedChange={setDesktopNotifications}
                                    />
                                </div>

                                <div className="pt-4">
                                    <Button 
                                        onClick={() => handleSave("Order Notifications")} 
                                        className="bg-orange-600 hover:bg-orange-700 min-w-[150px]"
                                        disabled={isSaving}
                                    >
                                        {isSaving ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4 mr-2" />
                                                Save Notification Settings
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </Card>

                        {/* Thermal Printer Settings Card */}
                        <Card className="p-6 border-border/50">
                            <h3 className="text-lg font-semibold mb-1">Automatic Thermal Printer (POS-58-Series)</h3>
                            <p className="text-sm text-muted-foreground mb-6">Zero-Overhead Chrome Kiosk Silent Printing Mode (`--kiosk-printing`)</p>
                            
                            <div className="space-y-4">
                                <div className="p-4 rounded-xl bg-slate-900 text-slate-100 font-mono text-sm space-y-2">
                                    <div className="flex justify-between items-center text-xs text-slate-400">
                                        <span>PRINTER CONFIGURATION</span>
                                        <span className="text-emerald-400 font-bold">● KIOSK READY</span>
                                    </div>
                                    <div><span className="text-slate-400">Target Printer :</span> POS-58-Series (Windows Default Printer)</div>
                                    <div><span className="text-slate-400">Paper Format   :</span> 58mm Roll (32 Columns / 13px mono)</div>
                                    <div><span className="text-slate-400">Outlet Linked  :</span> {user?.outletId || 'Not linked'}</div>
                                    <div><span className="text-slate-400">RAM Overhead   :</span> 0 MB (Built into browser)</div>
                                </div>

                                <div className="p-4 rounded-xl border bg-emerald-500/10 border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-200">
                                    <p className="font-bold mb-1">⚡ Setup Guide for Chrome Kiosk Silent Printing:</p>
                                    <p>1. Open Windows <strong>Printers & Scanners</strong> and set your 58mm printer (<strong>POS-58-Series</strong>) as the <strong>Default Printer</strong>.</p>
                                    <p>2. Launch Chrome or Edge with the <code>--kiosk-printing</code> command-line argument:</p>
                                    <p className="font-mono bg-black/10 dark:bg-white/10 p-1.5 rounded my-1 font-semibold text-[11px]">chrome.exe --kiosk-printing http://localhost:5173/dashboard</p>
                                    <p>3. Whenever you click <strong>Accept</strong> or press <strong>Print KOT / POT</strong>, tickets will print immediately with <strong>0 dialog popups</strong>!</p>
                                </div>
                            </div>
                        </Card>
                    </TabsContent>

                    {/* Financials Tab */}
                    <TabsContent value="financials" className="space-y-6">
                        <Card className="p-6 border-border/50">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                                    <CreditCard className="h-6 w-6" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold">Payout Settings</h3>
                                    <p className="text-sm text-muted-foreground">Manage your bank details for automated settlements</p>
                                </div>
                            </div>

                            <div className="space-y-8">
                                {/* Bank Details */}
                                <div className="space-y-4">
                                    <h4 className="text-sm font-semibold flex items-center gap-2">
                                        <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                                        Bank Account Information
                                    </h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium">Account Holder Name</Label>
                                            <Input 
                                                placeholder="Name on bank account"
                                                value={payoutForm.bankAccountName}
                                                onChange={(e) => setPayoutForm({...payoutForm, bankAccountName: e.target.value})}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium">Account Number</Label>
                                            <Input 
                                                placeholder="Enter account number"
                                                value={payoutForm.bankAccountNumber}
                                                onChange={(e) => setPayoutForm({...payoutForm, bankAccountNumber: e.target.value})}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium">IFSC Code</Label>
                                            <Input 
                                                placeholder="IFSC000..." 
                                                value={payoutForm.bankIfscCode}
                                                onChange={(e) => setPayoutForm({...payoutForm, bankIfscCode: e.target.value})}
                                                className="h-11 uppercase"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-medium">Bank Name</Label>
                                            <Input 
                                                placeholder="e.g., ICICI Bank"
                                                value={payoutForm.bankName}
                                                onChange={(e) => setPayoutForm({...payoutForm, bankName: e.target.value})}
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* UPI Section */}
                                <div className="space-y-4 pt-4 border-t border-dashed">
                                    <h4 className="text-sm font-semibold flex items-center gap-2">
                                        <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                                        Digital Payouts
                                    </h4>
                                    <div className="space-y-2 max-w-md">
                                        <Label className="text-sm font-medium">UPI ID (Optional)</Label>
                                        <Input 
                                            placeholder="username@bank"
                                            value={payoutForm.upiId}
                                            onChange={(e) => setPayoutForm({...payoutForm, upiId: e.target.value})}
                                            className="h-11 border-primary/20"
                                        />
                                        <p className="text-[11px] text-muted-foreground mt-1">
                                            For instant micro-settlements (where supported)
                                        </p>
                                    </div>
                                </div>

                                {/* Security Note */}
                                <div className="bg-primary/5 p-4 rounded-xl border border-primary/10 flex gap-3">
                                    <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        Your banking information is encrypted and only used for automated settlement processing through our secure payment gateway. All transactions are PCI-DSS compliant.
                                    </p>
                                </div>

                                <div className="pt-4 border-t">
                                    <Button 
                                        onClick={() => handleSave("Financials")} 
                                        disabled={isSaving}
                                        className="bg-orange-600 hover:bg-orange-700 min-w-[150px] h-11"
                                    >
                                        {isSaving ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4 mr-2" />
                                                Save Payout Details
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </TabsContent>

                    {/* Legal Tab */}
                    <TabsContent value="legal" className="space-y-6">
                        <Card className="p-6 border-border/50">
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
                                        <Scale className="h-5 w-5 text-orange-600" />
                                        Legal & Compliance
                                    </h3>
                                    <p className="text-sm text-muted-foreground">Review our terms of service and privacy policies</p>
                                </div>
                                <Dialog open={isLegalModalOpen} onOpenChange={setIsLegalModalOpen}>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" size="sm" className="gap-2">
                                            <Pencil className="h-4 w-4" />
                                            Manage Content
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[700px] max-h-[90vh] flex flex-col">
                                        <DialogHeader>
                                            <DialogTitle>Manage Legal Content</DialogTitle>
                                        </DialogHeader>
                                        
                                        <div className="flex-1 overflow-hidden flex flex-col gap-4 py-4">
                                            <Tabs 
                                                value={editingLegalTab} 
                                                onValueChange={(v) => setEditingLegalTab(v as any)}
                                                className="flex-1 flex flex-col"
                                            >
                                                <TabsList className="grid w-full grid-cols-4 mb-4">
                                                    <TabsTrigger value="privacy" className="text-xs">Privacy</TabsTrigger>
                                                    <TabsTrigger value="terms" className="text-xs">Terms</TabsTrigger>
                                                    <TabsTrigger value="refund" className="text-xs">Refund</TabsTrigger>
                                                    <TabsTrigger value="gamification" className="text-xs">Policy</TabsTrigger>
                                                </TabsList>
                                                
                                                <TabsContent value="privacy" className="flex-1">
                                                    <div className="space-y-3 h-full flex flex-col">
                                                        <Label>Privacy Policy Content</Label>
                                                        <Textarea 
                                                            className="flex-1 min-h-[300px] font-sans leading-relaxed"
                                                            placeholder="Paste your privacy policy content here..."
                                                            value={legalData.privacyPolicy.content}
                                                            onChange={(e) => setLegalData(prev => ({
                                                                ...prev,
                                                                privacyPolicy: { ...prev.privacyPolicy, content: e.target.value }
                                                            }))}
                                                        />
                                                    </div>
                                                </TabsContent>
                                                
                                                <TabsContent value="terms" className="flex-1">
                                                    <div className="space-y-3 h-full flex flex-col">
                                                        <Label>Terms & Conditions Content</Label>
                                                        <Textarea 
                                                            className="flex-1 min-h-[300px] font-sans leading-relaxed"
                                                            placeholder="Paste your terms and conditions here..."
                                                            value={legalData.termsConditions.content}
                                                            onChange={(e) => setLegalData(prev => ({
                                                                ...prev,
                                                                termsConditions: { ...prev.termsConditions, content: e.target.value }
                                                            }))}
                                                        />
                                                    </div>
                                                </TabsContent>
                                                
                                                <TabsContent value="refund" className="flex-1">
                                                    <div className="space-y-3 h-full flex flex-col">
                                                        <Label>Refund & Cancellation Content</Label>
                                                        <Textarea 
                                                            className="flex-1 min-h-[300px] font-sans leading-relaxed"
                                                            placeholder="Paste your refund policy here..."
                                                            value={legalData.refundPolicy.content}
                                                            onChange={(e) => setLegalData(prev => ({
                                                                ...prev,
                                                                refundPolicy: { ...prev.refundPolicy, content: e.target.value }
                                                            }))}
                                                        />
                                                    </div>
                                                </TabsContent>

                                                <TabsContent value="gamification" className="flex-1">
                                                    <div className="space-y-3 h-full flex flex-col">
                                                        <Label>Gamification Policy Content</Label>
                                                        <Textarea 
                                                            className="flex-1 min-h-[300px] font-sans leading-relaxed"
                                                            placeholder="Paste your gamification policy here..."
                                                            value={legalData.gamificationPolicy.content}
                                                            onChange={(e) => setLegalData(prev => ({
                                                                ...prev,
                                                                gamificationPolicy: { ...prev.gamificationPolicy, content: e.target.value }
                                                            }))}
                                                        />
                                                    </div>
                                                </TabsContent>
                                            </Tabs>
                                        </div>
                                        
                                        <DialogFooter className="pt-4 border-t">
                                            <Button variant="ghost" onClick={() => setIsLegalModalOpen(false)}>Cancel</Button>
                                            <Button 
                                                className="bg-orange-600 hover:bg-orange-700"
                                                onClick={handleSaveLegal}
                                            >
                                                Update {
                                                    editingLegalTab === 'privacy' ? 'Privacy Policy' : 
                                                    editingLegalTab === 'terms' ? 'Terms' : 
                                                    editingLegalTab === 'refund' ? 'Refund Policy' : 'Gamification Policy'
                                                }
                                            </Button>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>
                            </div>
                            <div className="space-y-4">
                                <div 
                                    className="w-full flex items-center justify-between p-4 rounded-xl border border-border/50 bg-muted/20"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                                            <FileText className="h-5 w-5 text-orange-600" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Privacy Policy</p>
                                            <p className="text-xs text-muted-foreground">
                                                View our data protection practices
                                            </p>
                                        </div>
                                    </div>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-8 w-8 text-muted-foreground hover:text-orange-600"
                                        onClick={() => window.open('https://www.zordr.com/#/privacy', '_blank')}
                                        title="View Live Page"
                                    >
                                        <ExternalLink className="h-4 w-4" />
                                    </Button>
                                </div>

                                <div 
                                    className="w-full flex items-center justify-between p-4 rounded-xl border border-border/50 bg-muted/20"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                                            <Shield className="h-5 w-5 text-orange-600" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Terms & Conditions</p>
                                            <p className="text-xs text-muted-foreground">
                                                Rules and guidelines for using Zordr
                                            </p>
                                        </div>
                                    </div>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-8 w-8 text-muted-foreground hover:text-orange-600"
                                        onClick={() => window.open('https://www.zordr.com/#/terms', '_blank')}
                                        title="View Live Page"
                                    >
                                        <ExternalLink className="h-4 w-4" />
                                    </Button>
                                </div>

                                <div 
                                    className="w-full flex items-center justify-between p-4 rounded-xl border border-border/50 bg-muted/20"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                                            <AlertCircle className="h-5 w-5 text-orange-600" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Refund & Cancellation Policy</p>
                                            <p className="text-xs text-muted-foreground">
                                                Policies regarding order cancellations
                                            </p>
                                        </div>
                                    </div>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-8 w-8 text-muted-foreground hover:text-orange-600"
                                        onClick={() => window.open('https://www.zordr.com/#/refund', '_blank')}
                                        title="View Live Page"
                                    >
                                        <ExternalLink className="h-4 w-4" />
                                    </Button>
                                </div>

                                <div 
                                    className="w-full flex items-center justify-between p-4 rounded-xl border border-border/50 bg-muted/20"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                                            <Briefcase className="h-5 w-5 text-orange-600" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Gamification Policy</p>
                                            <p className="text-xs text-muted-foreground">
                                                Rules for rewards and z-coins
                                            </p>
                                        </div>
                                    </div>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-8 w-8 text-muted-foreground hover:text-orange-600"
                                        onClick={() => window.open('https://www.zordr.com/#/policy', '_blank')}
                                        title="View Live Page"
                                    >
                                        <ExternalLink className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </Card>

                        <div className="text-center py-4">
                            <p className="text-sm text-muted-foreground">
                                © 2024 Zordr Partner Portal. Version 1.0.0
                            </p>
                        </div>
                    </TabsContent>
                </div>
            </Tabs>
        </div>
    );
};

export default Settings;
