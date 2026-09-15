import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Clock, Printer, Search, ChefHat, ShoppingBag, Trophy, Filter, AlertTriangle, Volume2, VolumeX, XCircle, Loader2, Timer, QrCode, Banknote, ShieldCheck, UserCheck, Ticket, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { getTodaySlots, formatDisplayTime, isWeekday } from "@/utils/timeSlots";
import { usePartner } from "@/context/PartnerContext";
import { PrepTimer } from "./PrepTimer";
import { PrinterService } from "@/utils/printer";
import { WebUsbPrinter } from "@/utils/webUsbPrinter";

// Sound URL
const NOTIFICATION_SOUND_URL = "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3";

// Define Interfaces
interface Customer {
  name: string;
  rank: string;
  allergies?: string[];
}

interface Order {
  id: string;
  orderNumber: string; // Display ID (e.g., ZOR-12345)
  _id?: string; // Internal UUID from backend
  items: { name: string; qty: number; prepTime?: number }[];
  status: string;
  total: number;
  time: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string (for timer start)
  pickupSlot?: string;
  type: string;
  customer: Customer;
  cancellationReason?: string;
  paymentMethod?: string; // 'COD' or 'Prepaid'
  paymentStatus?: string;
  // Pickup Flow Fields
  pickupToken?: string;
  pickupStatus?: string; // 'NOT_PICKED' | 'PICKED'
  pickupVerifiedAt?: string;
  pickupVerifiedBy?: string; // 'student_scan' | 'partner_manual'
  isReadyAt?: string;
  // Financials
  platformFee?: number;
  netPayout?: number;
  couponCode?: string;
  couponDiscount?: number;
  // COD Flow Fields
  arrivalSlot?: string;
  paymentConfirmedAt?: string;
  isSlotShifted?: boolean;
  isCodPending?: boolean;
}

// Business hours will be dynamically loaded
// TIME_SLOTS generated in component based on business hours

const OrdersTab = ({ isOpen = true }: { isOpen?: boolean }) => {
  const queryClient = useQueryClient();
  const [autoPrint, setAutoPrint] = useState(() => {
    const saved = localStorage.getItem('autoPrintKOT');
    return saved !== null ? saved === 'true' : true; // Default to true if not set
  });
  const [autoConfirm, setAutoConfirm] = useState(false); // Initial state, will sync with backend

  // Business hours state (can be fetched from API in future)
  // Fetch Outlet Data for Business Hours
  // Better: use the same query key as other components to hit cache
  const { user } = usePartner(); // Need to import usePartner
  const { data: outletData } = useQuery({
    queryKey: ['partnerOutlet', user?.outletId],
    queryFn: async () => {
      if (!user?.outletId) return null;
      const response = await apiFetch(`/outlets/${user.outletId}`);
      return response.data;
    },
    enabled: !!user?.outletId,
    staleTime: 1000 * 60 * 5 // 5 minutes
  });

  const businessHours = outletData?.operatingHours || {
    weekdays: { open: "08:00", close: "20:00", enabled: true },
    sunday: { open: "09:00", close: "18:00", enabled: true },
  };

  // Sync autoConfirm with backend when outletData loads
  useEffect(() => {
    if (outletData) {
      // If backend has the field, use it. Default to false.
      setAutoConfirm(!!outletData.autoConfirm);

      // Sync slotInterval with backend if available
      if (outletData.operatingHours?.slotInterval) {
        const interval = parseInt(outletData.operatingHours.slotInterval);
        if (!isNaN(interval)) {
          setSlotInterval(interval);
          // Also update localStorage so it's consistent
          localStorage.setItem('slotInterval', interval.toString());
        }
      }
    }
  }, [outletData]);

  // WebUSB / WebSerial Thermal Printer State
  const [usbPrinterStatus, setUsbPrinterStatus] = useState(() => WebUsbPrinter.getStatus());

  // Attempt auto-connect on mount
  useEffect(() => {
    WebUsbPrinter.autoConnect().then(() => {
      setUsbPrinterStatus(WebUsbPrinter.getStatus());
    });
  }, []);

  const handleConnectUsbPrinter = async () => {
    const success = await WebUsbPrinter.requestDevice();
    setUsbPrinterStatus(WebUsbPrinter.getStatus());
    if (success) {
      toast.success("Thermal Printer Connected via Direct USB/Serial!");
    } else {
      toast.error("Printer connection cancelled or not supported");
    }
  };

  // Persist autoPrint setting to localStorage
  useEffect(() => {
    localStorage.setItem('autoPrintKOT', autoPrint.toString());
  }, [autoPrint]);

  // Slot interval setting - read from localStorage (set in Settings page)
  const [slotInterval, setSlotInterval] = useState(() => {
    const saved = localStorage.getItem('slotInterval');
    return saved ? parseInt(saved) : 30; // Default: 30 minutes
  });

  // Listen for changes to slotInterval in localStorage
  useEffect(() => {
    const handleStorageChange = () => {
      const saved = localStorage.getItem('slotInterval');
      if (saved) {
        setSlotInterval(parseInt(saved));
      }
    };

    // Listen for storage events (when changed in another tab/component)
    window.addEventListener('storage', handleStorageChange);

    // Custom event for same-page updates
    window.addEventListener('slotIntervalChanged', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('slotIntervalChanged', handleStorageChange);
    };
  }, []);

  // --- FETCH TIME SLOTS (Server-Side) ---
  const { data: serverSlots = [] } = useQuery({
    queryKey: ['outletSlots', user?.outletId, slotInterval],
    queryFn: async () => {
      if (!user?.outletId) return [];
      const response = await apiFetch(`/outlets/${user.outletId}/slots?includePast=true`);
      if (response.success) {
        const buffer = outletData?.operatingHours?.prepBuffer || 10;
        return response.data.map((s: any) => {
          // Apply offset to startTime to match partner order display
          const [h, m] = s.startTime.split(':').map(Number);
          let totalMins = h * 60 + m - buffer;
          if (totalMins < 0) totalMins += 1440; // Wrap around for early morning
          
          const shiftedH = Math.floor(totalMins / 60);
          const shiftedM = totalMins % 60;
          const shiftedTime = `${shiftedH.toString().padStart(2, '0')}:${shiftedM.toString().padStart(2, '0')}`;
          
          return formatDisplayTime(shiftedTime, slotInterval);
        });
      }
      return [];
    },
    enabled: !!user?.outletId && !!outletData
  });



  const [selectedSlot, setSelectedSlot] = useState("All Slots");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [historyDays, setHistoryDays] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  // Rejection Dialog State
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [orderToReject, setOrderToReject] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("Item Out of Stock");

  // Audio Reference
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const printedOrdersRef = useRef<Set<string>>(new Set());

  // --- PRINT HANDLER (for single direct KOTs) ---
  const handlePrintKOT = async (orderId: string) => {
    try {
      const response = await apiFetch('/pickup/generate-kot', {
        method: 'POST',
        data: { orderId }
      });
      if (response.success && response.data?.kotPayload) {
        PrinterService.printKOT(response.data.kotPayload);
        toast.success("KOT Sent to Printer");
        printedOrdersRef.current.add(orderId);
      }
    } catch (error: any) {
      toast.error("Failed to print KOT: " + error.message);
    }
  };

  // --- PRINT HANDLER (for POTs) ---
  const handlePrintPOT = async (orderId: string) => {
    try {
      const response = await apiFetch('/pickup/generate-pot', {
        method: 'POST',
        data: { orderId }
      });
      if (response.success && response.data?.potPayload) {
        PrinterService.printPOT(response.data.potPayload);
        toast.success("POT Sent to Printer");
      }
    } catch (error: any) {
      toast.error("Failed to print POT: " + error.message);
    }
  };

  // --- AUTOMATIC THERMAL PRINT REPRINT HANDLER (Local Print Bridge) ---
  const handleThermalReprint = async (orderId: string, jobType: 'KOT' | 'POT' = 'KOT') => {
    try {
      const response = await apiFetch('/print-jobs/reprint', {
        method: 'POST',
        data: { orderId, jobType }
      });
      if (response.success) {
        toast.success(`Thermal ${jobType} reprint queued for POS-58-Series`);
      }
    } catch (error: any) {
      toast.error("Failed to queue thermal reprint: " + error.message);
    }
  };

  // --- BATCH KOT POLLING (Redis Cache Hook) ---
  useQuery({
    queryKey: ['partnerBatchKOTs'],
    queryFn: async () => {
      // Only poll if auto-print is enabled, saving resources
      if (!autoPrint) return [];

      const response = await apiFetch('/pickup/partner/kots/ready');
      const kots = response.data || [];

      if (kots.length > 0) {
        // Send to print queue sequentially to avoid blocking the JS thread before ack is fully sent
        for (const kot of kots) {
          // Avoid re-printing if already in process
          if (!printedOrdersRef.current.has(kot.id)) {
            printedOrdersRef.current.add(kot.id); // Add kotId immediately

            // Reformat items array to match printer requirements if needed
            const kotPayload = {
              type: 'KOT' as const,
              orderNumber: kot.orderNumber || kot.id.slice(-6).toUpperCase(), // Use backend number if available
              outletName: kot.outletName || outletData?.name || "Kitchen Area",
              outletAddress: kot.outletAddress || outletData?.address || outletData?.location?.address || "",
              pickupSlot: kot.pickupSlot,
              orderType: kot.orderType,
              items: typeof kot.items === 'string' ? JSON.parse(kot.items) : kot.items,
              createdAt: kot.createdAt || new Date().toISOString(),
              printedAt: new Date().toISOString()
            };

            try {
              // 1. Immediately AWAIT the backend acknowledgment 
              await apiFetch('/pickup/partner/kots/printed', {
                method: 'POST',
                data: { kotIds: [kot.id] }
              });

              // 2. Only after it's acknowledged, trigger window.print()
              PrinterService.printKOT(kotPayload);
            } catch (e) {
              console.error("Failed to ack print, suppressing print to avoid infinite loops", e);
              // Fallback: we remove it from the session set so it can be retried 
              // at the next network poll if the backend is still sending it
              printedOrdersRef.current.delete(kot.id);
            }
          }
        }
      }
      return kots;
    },
    refetchInterval: autoPrint ? 30000 : false, // Poll every 30 seconds
  });

  // --- FETCH ORDERS ---
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['partnerOrders', historyDays],
    queryFn: async () => {
      const response = await apiFetch(`/orders/partner/orders?lookbackDays=${historyDays}`);
      return response.data || [];
    },
    refetchInterval: 5000, // Poll every 5 seconds
  });

  // --- MUTATIONS ---
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/orders/${id}/status`, { method: 'PUT', data: { status } }),
    onSuccess: (data, variables: any) => {
      const displayId = variables.displayId || variables.id;
      queryClient.invalidateQueries({ queryKey: ['partnerOrders'] });
      if (variables.status === 'preparing') {
        toast.success(`Order ${displayId} Accepted`);
        if (autoPrint) {
          const kotPayload = data?.data?.printPayload?.payload || data?.data?.kotPayload;
          if (kotPayload) {
            try {
              PrinterService.printKOT(kotPayload);
            } catch (e) {
              console.error("KOT Print failed", e);
            }
          } else {
            handlePrintKOT(variables.id);
          }
        }
      }
      if (variables.status === 'ready') {
        toast.success(`Order ${displayId} Marked Ready`);
        if (autoPrint) {
          const potPayload = data?.data?.printPayload?.payload || data?.data?.potPayload;
          if (potPayload) {
            try {
              PrinterService.printPOT(potPayload);
            } catch (e) {
              console.error("POT Print failed", e);
            }
          } else {
            handlePrintPOT(variables.id);
          }
        }
      }
      if (variables.status === 'picked' || variables.status === 'delivered') toast.success(`Order ${displayId} Completed`);
    },
    onError: (error: any) => {
      toast.error(`Failed to update status: ${error.message}`);
    }
  });

  const rejectOrderMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      // ✅ Use status endpoint (partner-accessible) instead of /cancel (customer-only)
      apiFetch(`/orders/${id}/status`, { method: 'PUT', data: { status: 'cancelled', reason } }),
    onSuccess: (_, variables: any) => {
      const displayId = variables.displayId || variables.id;
      queryClient.invalidateQueries({ queryKey: ['partnerOrders'] });
      toast.error(`Order ${displayId} Rejected`);
      setIsRejectOpen(false);
      setOrderToReject(null);
    },
    onError: (error: any) => {
      toast.error(`Failed to reject order: ${error.message}`);
    }
  });

  // COD Payment Confirmation Mutation (NEW: triggers preparation)
  const confirmCodMutation = useMutation({
    mutationFn: ({ orderId }: { orderId: string }) =>
      apiFetch(`/payments/confirm-cod`, { method: 'POST', data: { orderId } }),
    onSuccess: (data, variables: any) => {
      queryClient.invalidateQueries({ queryKey: ['partnerOrders'] });
      toast.success(`Payment confirmed — preparing Order ${variables.displayId || variables.orderId}`);
      // Auto-print KOT if returned from backend
      const kotPayload = data?.data?.kotPayload;
      if (kotPayload && autoPrint) {
        try {
          PrinterService.printKOT(kotPayload);
        } catch (e) {
          console.error('KOT Print failed after COD confirm', e);
        }
      }
    },
    onError: (error: any) => {
      toast.error(`Failed to confirm COD: ${error.message || 'Unknown error'}`);
    }
  });

  // Manual Pickup Complete Mutation
  const manualCompleteMutation = useMutation({
    mutationFn: ({ orderId }: { orderId: string }) =>
      apiFetch(`/pickup/manual-complete`, { method: 'POST', data: { orderId } }),
    onSuccess: (_, variables: any) => {
      queryClient.invalidateQueries({ queryKey: ['partnerOrders'] });
      toast.success(`Order ${variables.displayId || variables.orderId} manually completed`);
    },
    onError: (error: any) => {
      toast.error(`Failed to complete: ${error.message || 'Unknown error'}`);
    }
  });

  // Initialize Audio
  useEffect(() => {
    audioRef.current = new Audio(NOTIFICATION_SOUND_URL);
    audioRef.current.loop = true;
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Play Sound for New Orders
  useEffect(() => {
    const hasNewOrders = orders.some((o: Order) => o.status === 'confirmed' || o.status === 'pending'); // 'confirmed' is 'new' in our DB logic
    if (hasNewOrders && !isMuted && audioRef.current) {
      audioRef.current.play().catch((e) => console.log("Audio play prevented:", e));
    } else if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [orders, isMuted]);

  // Legacy Auto-Print KOT Logic removed: bulk printing is now handled exclusively 
  // by the partnerBatchKOTs redis polling query to prevent infinite reprint loops on refresh.

  // Actions
  const updateStatus = (id: string, newStatus: string, displayId: string) => {
    // Map frontend status to backend status if needed
    // Frontend: new -> preparing -> ready -> picked
    // Backend: confirmed -> preparing -> ready -> completed (or delivered)

    let backendStatus = newStatus;
    if (newStatus === 'picked') backendStatus = 'delivered'; // or completed

    // Pass displayId to mutation variables so toast can use it
    updateStatusMutation.mutate({ id, status: backendStatus, displayId } as any);
  };

  const handleRejectClick = (order: Order) => {
    setOrderToReject(order.id);
    setIsRejectOpen(true);  // ← was missing: dialog was never opened
  };

  const confirmRejection = () => {
    if (!orderToReject) return;
    // We need to pass displayId. Since we don't have it in state, we can find the order.
    const order = orders.find((o: Order) => o.id === orderToReject);
    rejectOrderMutation.mutate({ id: orderToReject, reason: rejectionReason, displayId: order?.orderNumber } as any);
  };

  // Helper to update auto-confirm setting
  const toggleAutoConfirm = async (checked: boolean) => {
    setAutoConfirm(checked); // Optimistic update
    try {
      if (user?.outletId) {
        await apiFetch(`/outlets/${user.outletId}/auto-confirm`, {
          method: 'PUT',
          data: { autoConfirm: checked }
        });
        toast.success(`Auto-Confirm ${checked ? 'Enabled' : 'Disabled'}`);
      }
    } catch (error) {
      console.error("Failed to update auto-confirm", error);
      setAutoConfirm(!checked); // Revert on failure
      toast.error("Failed to update setting");
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed": // New
      case "pending":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800";
      case "preparing": return "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 border-orange-200 dark:border-orange-800";
      case "ready": return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 border-green-200 dark:border-green-800";
      case "payment_pending": return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800";
      case "picked": return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
      default: return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
    }
  };

  const getRankColor = (rank: string) => {
    switch (rank) {
      case "Z-Legend": return "text-yellow-500 fill-yellow-500/20";
      case "Flavor Master": return "text-orange-500 fill-orange-500/20";
      case "Daily Diner": return "text-red-500 fill-red-500/20";
      case "Frequent Feaster": return "text-rose-400 fill-rose-400/20";
      case "Connoisseur": return "text-pink-400 fill-pink-400/20";
      case "Gourmet": return "text-purple-400 fill-purple-400/20";
      case "Taster": return "text-indigo-400 fill-indigo-400/20";
      case "Foodie": return "text-cyan-400 fill-cyan-400/20";
      case "Regular": return "text-teal-400 fill-teal-400/20";
      case "Appetizer": return "text-green-400 fill-green-400/20";
      case "Explorer": return "text-blue-400 fill-blue-400/20";
      case "Starter": return "text-gray-400 fill-gray-400/20";
      default: return "text-muted-foreground/50";
    }
  };

  // Filter Orders by meal period and slot
  const liveOrders = orders.filter((o: Order) => ['confirmed', 'pending', 'preparing', 'ready', 'payment_pending', 'picked'].includes(o.status));
  const pastOrders = orders.filter((o: Order) => ['delivered', 'completed', 'cancelled'].includes(o.status));

  // --- FILTER SLOTS LOGIC (Limit upcoming slots based on interval) ---
  const currentMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const upcomingLimit = slotInterval <= 15 ? 4 : 2;
  let upcomingCount = 0;

  const filteredTimeSlots = ["All Slots", ...serverSlots].filter(slot => {
    if (slot === "All Slots") return true;

    // Parse the slot string (e.g., "10:00 - 10:30 AM") to get end time
    const parts = slot.split(' - ');
    if (parts.length < 2) return true;

    const endTimeStr = parts[1].trim();
    // Use a more robust regex to handle cases where AM/PM might be anywhere or missing
    const isPM = /PM/i.test(endTimeStr);
    let timePart = endTimeStr.replace(/[AP]M/i, '').trim();
    let [hoursStr, minutesStr] = timePart.split(':');
    let hours = parseInt(hoursStr);
    const minutes = parseInt(minutesStr);

    if (isPM && hours !== 12) hours += 12;
    if (!isPM && hours === 12) hours = 0;

    const slotEndMinutes = hours * 60 + minutes;

    // Check if slot has active orders
    const hasLiveOrders = liveOrders.some((o: Order) => {
      const orderTime = o.pickupSlot || o.time;
      if (!orderTime) return false;
      return formatDisplayTime(orderTime, slotInterval) === slot;
    });

    const isUpcoming = slotEndMinutes > currentMinutes;

    // Rule 1: Always show slots that have active orders (even if past)
    if (hasLiveOrders) {
      if (isUpcoming) upcomingCount++;
      return true;
    }

    // Rule 2: Show future/present slots up to the limit
    if (isUpcoming && upcomingCount < upcomingLimit) {
      upcomingCount++;
      return true;
    }

    return false;
  });

  const filteredOrdersBySlot = selectedSlot === "All Slots"
    ? liveOrders
    : liveOrders.filter((order: Order) => {
      const orderTime = order.pickupSlot || order.time;
      if (!orderTime) return false;
      return formatDisplayTime(orderTime, slotInterval) === selectedSlot;
    });

  const filteredOrders = (selectedStatus === "all"
    ? filteredOrdersBySlot.filter((o: Order) => o.status === 'pending' || (o.status === 'confirmed' && o.paymentMethod !== 'COD'))
    : filteredOrdersBySlot.filter((order: Order) => {
      if (selectedStatus === "new") return order.status === 'confirmed' && order.paymentMethod === 'COD';
      if (selectedStatus === "preparing") return order.status === 'preparing';
      if (selectedStatus === "ready") return order.status === 'ready';
      return true;
    })).filter((order: Order) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      // Match name, full order number, or last 4 digits
      return (
        order.customer.name.toLowerCase().includes(q) ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.orderNumber.slice(-4).includes(q) ||
        order.id.slice(-4).includes(q)
      );
    });

  const OrderCard = ({ order, isPast = false }: { order: Order, isPast?: boolean }) => (
    <Card className={`p-0 overflow-hidden border-l-4 flex flex-col h-full ${order.paymentMethod === 'COD' ? 'bg-green-200/40 dark:bg-green-900/40 border-2 border-green-500/50' : ''} ${(order.status === 'confirmed' || order.status === 'pending') ? 'border-l-blue-500 shadow-md shadow-blue-100 dark:shadow-none animate-pulse' :
      order.status === 'preparing' ? 'border-l-orange-500' :
        order.status === 'ready' ? 'border-l-green-500' : 'border-l-gray-300'
      } transition-all hover:shadow-lg`}>

      <div className="flex-1">
        {/* PRIMARY HEADER: WHEN TO PREPARE (Time Slot) */}
        <div className="p-3 bg-muted/20 border-b border-border/50 flex justify-between items-center">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1">
              <Clock className="h-3 w-3" /> Pickup At
            </span>
            <span className="text-2xl font-display font-bold text-primary leading-none mt-1">
              {formatDisplayTime(order.pickupSlot || order.time, slotInterval)}
            </span>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5">
              {/* STATUS BADGE */}
              <Badge variant="outline" className={`capitalize border-0 ${getStatusColor(order.status)}`}>
                {order.status === 'ready' ? 'Ready' : order.status === 'confirmed' ? 'New' : order.status === 'payment_pending' ? 'Payment Pending' : order.status === 'picked' ? 'Picked Up' : order.isCodPending ? 'Awaiting Payment' : order.status}
              </Badge>

              {/* COD Pending: Awaiting Arrival badge */}
              {order.isCodPending && (
                <Badge variant="outline" className="border-0 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 gap-1 text-[10px] px-1.5 animate-pulse">
                  <Clock className="h-3 w-3" /> Awaiting Arrival
                </Badge>
              )}

              {/* Slot Shifted badge */}
              {order.isSlotShifted && (
                <Badge variant="outline" className="border-0 bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 gap-1 text-[10px] px-1.5">
                  ⚠ Delayed
                </Badge>
              )}

              {/* QR Generated badge on Ready orders */}
              {/* QR Generated badge on Ready orders - Commented out for manual-only completion
              {order.status === 'ready' && order.pickupToken && (
                <Badge variant="outline" className="border-0 bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 gap-1 text-[10px] px-1.5">
                  <QrCode className="h-3 w-3" /> QR
                </Badge>
              )} 
              */}

              {/* UNPAID / PAID BADGE (Critical for COD) */}
              {order.paymentMethod === 'COD' && order.status !== 'picked' && order.status !== 'completed' && order.status !== 'delivered' && (
                <Badge variant="outline" className="border-0 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800 text-[10px] px-1.5 font-bold animate-pulse">
                  Cash to Collect: ₹{order.total}
                </Badge>
              )}
              {order.paymentMethod === 'Prepaid' && (
                <Badge variant="outline" className="border-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-[10px] px-1.5">
                  Paid Online
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
              <span>#{order.orderNumber}</span>
              {/* Payment Method Text (Kept for reference but smaller/less visual weight now that we have the badge) */}
              <span className="opacity-70">{order.paymentMethod}</span>
            </div>
          </div>
        </div>

        {/* CUSTOMER INFO & TOTAL */}
        <div className="px-4 py-2 bg-card border-b border-border/50 flex justify-between items-center text-sm">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="font-medium truncate">{order.customer.name}</span>
            {!isPast && order.customer.rank && order.customer.rank !== 'Starter' && (
              <Trophy className={`h-3 w-3 shrink-0 ${getRankColor(order.customer.rank)}`} />
            )}
            <span className="text-[10px] px-1.5 py-0.5 bg-secondary rounded text-secondary-foreground uppercase tracking-wider">{order.type}</span>
          </div>
          <div className="flex flex-col items-end">
            <div className="font-bold text-base">₹{order.total}</div>

            {/* Coupon Usage */}
            {order.couponCode && (
              <div className="text-[10px] text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded flex items-center gap-1 mt-1">
                <Ticket className="w-3 h-3" />
                <span className="font-medium">{order.couponCode}</span>
                <span className="font-bold">(-₹{order.couponDiscount})</span>
              </div>
            )}

            {/* Net Payout (Partner Share) */}
            {order.netPayout !== undefined && (
              <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1" title={`Total: ₹${order.total} - Fee: ₹${order.platformFee}`}>
                Net Earn: <span className={`font-bold ${order.netPayout > 0 ? 'text-green-600 dark:text-green-400' : 'text-foreground'}`}>₹{order.netPayout}</span>
              </div>
            )}
          </div>
        </div>

        {/* ALLERGY ALERT */}
        {!isPast && order.customer.allergies && order.customer.allergies.length > 0 && (
          <div className="mx-4 mt-3 p-2.5 bg-destructive/10 border border-destructive/20 rounded-md flex items-start gap-2 animate-pulse">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold text-destructive block mb-0.5">⚠️ ALLERGY ALERT</span>
              <span className="text-destructive/90 font-medium">
                Allergic to: <span className="underline decoration-destructive">{order.customer.allergies.join(", ")}</span>
              </span>
            </div>
          </div>
        )}

        {/* SECONDARY CONTENT: WHAT TO PREPARE (Food Items) */}
        <div className="px-4 py-3 space-y-2">
          {order.items.map((item: any, i: number) => (
            <div key={i} className="flex items-start justify-between text-base">
              <span className="text-foreground leading-snug">
                <span className="font-bold text-lg inline-block w-8">{item.qty}x</span>
                {item.name}
              </span>
              {/* Prep Timer for individual items - Only show when ACCEPTED (Preparing) */}
              {!isPast && item.prepTime && order.status === 'preparing' && (
                <div className="flex items-center gap-1">
                  <Timer className="w-3 h-3 text-muted-foreground" />
                  <PrepTimer startTime={order.updatedAt} prepTimeMinutes={item.prepTime} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Pickup Verification Indicator */}
      {order.pickupVerifiedAt && (
        <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 border-t border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs">
          <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="text-emerald-700 dark:text-emerald-300">
            Verified by: <span className="font-semibold">{order.pickupVerifiedBy === 'student_scan' ? 'Student Scan' : 'Partner Manual'}</span>
          </span>
          <span className="text-emerald-600/70 dark:text-emerald-400/70 ml-auto">
            {new Date(order.pickupVerifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      )}

      {!isPast && (
        <div className="p-3 bg-muted/30 border-t mt-auto flex flex-col gap-2">
          {/* --- NEW / CONFIRMED / COD PENDING --- */}
          {/* --- NEW / PENDING (Both Prepaid & COD) --- */}
          {order.status === 'pending' && (
            <div className="flex gap-2">
              {/* REJECT BUTTON */}
              <Button
                variant="outline"
                className="flex-1 h-10 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => handleRejectClick(order)}
                disabled={updateStatusMutation.isPending || rejectOrderMutation.isPending}
              >
                <XCircle className="w-4 h-4 mr-2" /> Reject
              </Button>
              <Button
                className="flex-[2] bg-primary hover:bg-primary/90 h-10 text-base font-semibold"
                onClick={() => {
                  const targetStatus = order.paymentMethod === 'COD' ? 'confirmed' : 'preparing';
                  updateStatus(order.id, targetStatus, order.orderNumber);
                }}
                disabled={updateStatusMutation.isPending}
              >
                <ChefHat className="w-5 h-5 mr-2" /> Accept
              </Button>
            </div>
          )}

          {/* --- CONFIRMED (COD Pending Payment) --- */}
          {order.status === 'confirmed' && order.paymentMethod === 'COD' && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 h-10 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => handleRejectClick(order)}
                disabled={confirmCodMutation.isPending || rejectOrderMutation.isPending}
              >
                <XCircle className="w-4 h-4 mr-2" /> Reject
              </Button>
              <Button
                className="flex-[2] bg-amber-600 hover:bg-amber-700 text-white h-10 text-base font-semibold"
                onClick={() => confirmCodMutation.mutate({ orderId: order.id, displayId: order.orderNumber } as any)}
                disabled={confirmCodMutation.isPending}
              >
                {confirmCodMutation.isPending ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : (
                  <Banknote className="w-5 h-5 mr-2" />
                )}
                Confirm Payment ₹{order.total}
              </Button>
            </div>
          )}

          {/* --- CONFIRMED (Prepaid - edge case/manual) --- */}
          {order.status === 'confirmed' && order.paymentMethod !== 'COD' && (
            <Button
              className="flex-1 bg-primary hover:bg-primary/90 h-10 text-base font-semibold"
              onClick={() => updateStatus(order.id, 'preparing', order.orderNumber)}
              disabled={updateStatusMutation.isPending}
            >
              <ChefHat className="w-5 h-5 mr-2" /> Start Preparing
            </Button>
          )}

          {/* --- PREPARING --- */}
          {order.status === 'preparing' && (
            <Button
              className="flex-1 bg-orange-600 hover:bg-orange-700 text-white h-10 text-base font-semibold"
              onClick={() => updateStatus(order.id, 'ready', order.orderNumber)}
              disabled={updateStatusMutation.isPending}
            >
              <ShoppingBag className="w-5 h-5 mr-2" /> Mark Ready
            </Button>
          )}

          {/* --- READY: Manual Complete Pickup Override --- */}
          {order.status === 'ready' && (
            <Button
              className="flex-1 bg-green-600 hover:bg-green-700 text-white h-10 text-base font-semibold"
              onClick={() => manualCompleteMutation.mutate({ orderId: order.id, displayId: order.orderNumber } as any)}
              // disabled={manualCompleteMutation.isPending || (order.pickupStatus !== 'PICKED' && !!order.pickupToken)} // Commented out for manual-only completion
              disabled={manualCompleteMutation.isPending}
              title="Complete Pickup"
            >
              {manualCompleteMutation.isPending ? (
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              ) : (
                <ShieldCheck className="w-5 h-5 mr-2" />
              )}
              Complete Pickup
            </Button>
          )}

          {/* --- PAYMENT PENDING (Legacy / edge case): Show Confirm Cash Button --- */}
          {order.status === 'payment_pending' && (
            <Button
              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white h-10 text-base font-semibold"
              onClick={() => manualCompleteMutation.mutate({ orderId: order.id, displayId: order.orderNumber } as any)}
              disabled={manualCompleteMutation.isPending}
            >
              {manualCompleteMutation.isPending ? (
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              ) : (
                <Banknote className="w-5 h-5 mr-2" />
              )}
              Complete Order
            </Button>
          )}

          {/* Print Button (available for preparing, ready, payment_pending) */}
          {order.status !== 'confirmed' && order.status !== 'pending' && (
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1 h-10 border-primary/30 text-primary hover:bg-primary/10 font-semibold" 
                title={['ready', 'picked', 'delivered', 'payment_pending'].includes(order.status) ? "Print POT" : "Print KOT"} 
                onClick={() => {
                  if (['ready', 'picked', 'delivered', 'payment_pending'].includes(order.status)) {
                    handlePrintPOT(order.id);
                  } else {
                    handlePrintKOT(order.id);
                  }
                }}
              >
                <Printer className="h-4 w-4 mr-2" />
                {['ready', 'picked', 'delivered', 'payment_pending'].includes(order.status) ? "Print POT" : "Print KOT"}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Show Cancellation Reason for Past Orders */}
      {isPast && order.cancellationReason && (
        <div className="p-2 bg-destructive/5 border-t border-destructive/10">
          <p className="text-xs text-destructive text-center font-medium">Cancelled: {order.cancellationReason}</p>
        </div>
      )}
    </Card>
  );

  if (isLoading) {
    return <div className="flex justify-center items-center h-96"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 bg-card p-4 rounded-xl border border-border/50 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search Order ID or Name..." 
            className="pl-9" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Button
            variant={usbPrinterStatus.isConnected ? "outline" : "default"}
            size="sm"
            onClick={handleConnectUsbPrinter}
            className={usbPrinterStatus.isConnected 
              ? "border-emerald-500/50 text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/20 font-semibold"
              : "bg-orange-600 hover:bg-orange-700 text-white font-semibold"}
            title={usbPrinterStatus.deviceName}
          >
            <Printer className="h-4 w-4 mr-1.5" />
            {usbPrinterStatus.isConnected ? `Connected: ${usbPrinterStatus.deviceName.slice(0, 14)}...` : "Connect Thermal Printer"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsMuted(!isMuted)}
            className={`text-muted-foreground ${!isMuted && liveOrders.some((o: Order) => o.status === 'confirmed') ? 'text-primary animate-pulse' : ''}`}
          >
            {isMuted ? <VolumeX className="h-4 w-4 mr-2" /> : <Volume2 className="h-4 w-4 mr-2" />}
            {isMuted ? "Unmute Alerts" : "Sound On"}
          </Button>
          <div className="flex items-center gap-2">
            <Switch id="autoprint" checked={autoPrint} onCheckedChange={setAutoPrint} />
            <Label htmlFor="autoprint" className="cursor-pointer">Auto-Print KOT</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="autoconfirm" checked={autoConfirm} onCheckedChange={toggleAutoConfirm} />
            <Label htmlFor="autoconfirm" className="cursor-pointer">Auto-Confirm</Label>
          </div>
        </div>
      </div>

      {/* REJECTION DIALOG */}
      <Dialog open={isRejectOpen} onOpenChange={setIsRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Order</DialogTitle>
            <DialogDescription>
              Please select a reason for rejecting this order. This will be sent to the customer.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label className="mb-2 block">Reason</Label>
            <Select value={rejectionReason} onValueChange={setRejectionReason}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Item Out of Stock">Item Out of Stock</SelectItem>
                <SelectItem value="Kitchen Too Busy">Kitchen Too Busy / High Wait Time</SelectItem>
                <SelectItem value="Outlet Closing Soon">Outlet Closing Soon</SelectItem>
                <SelectItem value="Equipment Failure">Equipment Failure</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmRejection} disabled={rejectOrderMutation.isPending}>
              {rejectOrderMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reject Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="live" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px] mb-6 bg-muted/50 p-1">
          <TabsTrigger value="live" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            Live Orders ({liveOrders.length})
          </TabsTrigger>
          <TabsTrigger value="past" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            Past Orders
          </TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="space-y-4 mt-0">

          {/* Time Slot Filter */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium text-muted-foreground">
              <Filter className="w-4 h-4" /> Filter by Pickup Slot
            </div>
            <div className="flex flex-wrap gap-3">
              {filteredTimeSlots.map((slot) => {
                const ordersInSlot = slot === "All Slots"
                  ? liveOrders.length
                  : liveOrders.filter((o: Order) => {
                    const orderTime = o.pickupSlot || o.time;
                    if (!orderTime) return false;
                    return formatDisplayTime(orderTime, slotInterval) === slot;
                  }).length;
                return (
                  <button
                    key={slot}
                    onClick={() => setSelectedSlot(slot)}
                    className={`
                      px-4 py-2 rounded-lg text-sm font-medium border transition-all shadow-sm
                      ${selectedSlot === slot
                        ? "bg-primary text-primary-foreground border-primary ring-2 ring-primary/20"
                        : ordersInSlot > 0 && slot !== "All Slots"
                          ? "bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700"
                          : "bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground hover:shadow-md"}
                    `}
                  >
                    <span className="flex items-center gap-1.5">
                      <span>{slot}</span>
                      {ordersInSlot > 0 && (
                        <span className={`flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-[10px] font-bold rounded-full ${selectedSlot === slot ? 'bg-white/20 text-white' : 'bg-primary text-primary-foreground'}`}>
                          {ordersInSlot}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Filter Bar */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              <Zap className="w-4 h-4 text-primary" /> Progress Overview
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { 
                  id: "all", 
                  label: "Incoming", 
                  statuses: ['confirmed', 'pending'],
                  activeClass: "bg-primary/10 border-primary ring-primary/20 text-primary",
                  textClass: "text-primary",
                  barClass: "bg-primary"
                },
                { 
                  id: "new", 
                  label: "Pending Payments", 
                  statuses: ['pending'],
                  activeClass: "bg-blue-500/10 border-blue-500 ring-blue-500/20 text-blue-600 dark:text-blue-400",
                  textClass: "text-blue-600 dark:text-blue-400",
                  barClass: "bg-blue-500"
                },
                { 
                  id: "preparing", 
                  label: "Preparing", 
                  statuses: ['preparing'],
                  activeClass: "bg-orange-500/10 border-orange-500 ring-orange-500/20 text-orange-600 dark:text-orange-400",
                  textClass: "text-orange-600 dark:text-orange-400",
                  barClass: "bg-orange-500"
                },
                { 
                  id: "ready", 
                  label: "Ready", 
                  statuses: ['ready'],
                  activeClass: "bg-green-500/10 border-green-500 ring-green-500/20 text-green-600 dark:text-green-400",
                  textClass: "text-green-600 dark:text-green-400",
                  barClass: "bg-green-500"
                },
              ].map((group) => {
                const count = filteredOrdersBySlot.filter(o => {
                  if (group.id === "all") return o.status === 'pending' || (o.status === 'confirmed' && o.paymentMethod !== 'COD');
                  if (group.id === "new") return o.status === 'confirmed' && o.paymentMethod === 'COD';
                  return group.statuses.includes(o.status);
                }).length;
                const isActive = selectedStatus === group.id;
                
                return (
                  <button
                    key={group.id}
                    onClick={() => setSelectedStatus(group.id)}
                    className={`
                      relative p-5 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1.5
                      ${isActive 
                        ? `${group.activeClass} shadow-md`
                        : "bg-card text-muted-foreground border-border/50 hover:bg-secondary/30 hover:border-muted-foreground/30 hover:shadow-lg"}
                    `}
                  >
                    <span className={`text-3xl font-display font-bold ${isActive ? group.textClass : "text-foreground"}`}>
                      {count}
                    </span>
                    <span className="text-[11px] uppercase font-black tracking-widest whitespace-nowrap">
                      {group.label}
                    </span>
                    {isActive && (
                      <div className={`absolute -bottom-0.5 left-1/3 right-1/3 h-1.5 ${group.barClass} rounded-t-full shadow-[0_-2px_10px_rgba(0,0,0,0.1)]`} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredOrders.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredOrders.map((order: Order) => <OrderCard key={order.id} order={order} />)}
            </div>
          ) : (
            <div className="text-center py-20 bg-muted/20 rounded-xl border-2 border-dashed border-border/50">
              <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4 animate-bounce" />
              <h3 className="font-display font-bold text-2xl mb-1 text-foreground/80">No Orders Found</h3>
              <p className="text-muted-foreground max-w-xs mx-auto">
                No <span className="font-bold text-primary">{selectedStatus !== 'all' ? selectedStatus : ''}</span> orders 
                {selectedSlot !== 'All Slots' ? ` for the ${selectedSlot} slot` : ''} at the moment.
              </p>
              {(selectedSlot !== "All Slots" || selectedStatus !== "all") && (
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setSelectedSlot("All Slots");
                    setSelectedStatus("all");
                  }} 
                  className="mt-6 rounded-full px-8 border-primary/20 hover:bg-primary/10 text-primary"
                >
                  Reset All Filters
                </Button>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="past" className="space-y-4 mt-0">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Clock className="w-4 h-4" /> History lookback
            </div>
            <div className="flex gap-2">
              {[1, 3, 7].map(days => (
                <Button
                  key={days}
                  variant={historyDays === days ? "default" : "outline"}
                  size="sm"
                  onClick={() => setHistoryDays(days)}
                  className="h-8 text-xs px-3"
                >
                  {days === 1 ? "24 Hours" : `${days} Days`}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 opacity-80">
            {pastOrders.filter((order: Order) => {
              if (!searchQuery) return true;
              const q = searchQuery.toLowerCase();
              return (
                order.customer.name.toLowerCase().includes(q) ||
                order.orderNumber.toLowerCase().includes(q) ||
                order.orderNumber.slice(-4).includes(q)
              );
            }).map((order: Order) => <OrderCard key={order.id} order={order} isPast />)}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default OrdersTab;