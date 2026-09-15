
import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { SidebarProvider, Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarFooter, SidebarTrigger } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { MapPin } from "lucide-react";
import { usePartner } from "@/context/PartnerContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";
import NotificationsSheet from "@/components/dashboard/NotificationsSheet";
import { MENU_ITEMS } from "@/constants/menu";
import { isCurrentlyOpen } from "@/utils/timeSlots";

const DashboardLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = usePartner();
    const queryClient = useQueryClient();

    // Determine active tab/page
    const searchParams = new URLSearchParams(location.search);
    const activeTab = location.pathname === '/dashboard'
        ? (searchParams.get('tab') || 'orders')
        : location.pathname.substring(1); // 'finance', 'settings'

    // --- FETCH OUTLET STATUS ---
    const { data: outlet } = useQuery({
        queryKey: ['partnerOutlet', user?.outletId],
        queryFn: async () => {
            if (!user?.outletId) return null;
            const response = await apiFetch(`/outlets/${user.outletId}`);
            return response.data;
        },
        enabled: !!user?.outletId
    });

    const isOutletOpen = outlet?.isOpen ?? false;

    // --- TOGGLE STATUS MUTATION ---
    const toggleStatusMutation = useMutation({
        mutationFn: (newStatus: boolean) =>
            apiFetch(`/outlets/${user?.outletId}/status`, { method: 'PUT', data: { isOpen: newStatus } }),
        onSuccess: (_, newStatus) => {
            queryClient.invalidateQueries({ queryKey: ['partnerOutlet'] });
            toast.success(newStatus ? "Outlet is now OPEN" : "Outlet is now CLOSED");
        },
        onError: (err: any) => toast.error(err.message || "Failed to update status")
    });

    const handleToggleOpen = (checked: boolean) => {
        // Strict Business Hours Check
        if (checked) {
            if (!outlet?.operatingHours || Object.keys(outlet.operatingHours).length === 0) {
                toast.error("Operation Denied: No business hours configured. Please set your 'Business Hours' in the Settings tab first.", {
                    duration: 5000,
                    action: {
                        label: "Go to Settings",
                        onClick: () => navigate("/settings")
                    }
                });
                return;
            }

            const isWithinHours = isCurrentlyOpen(outlet.operatingHours);
            if (!isWithinHours) {
                toast.error("Operation Denied: You are currently outside your configured business hours. Please update your 'Business Hours' in the Settings tab first to enable manual opening.", {
                    duration: 5000,
                    action: {
                        label: "Go to Settings",
                        onClick: () => navigate("/settings")
                    }
                });
                return;
            }
        }
        
        toggleStatusMutation.mutate(checked);
    };

    const defaultOpen = localStorage.getItem('sidebar:state') !== 'false';

    return (
        <SidebarProvider defaultOpen={defaultOpen}>
            <div className="min-h-screen flex w-full bg-background">
                <Sidebar collapsible="icon" className="border-r border-border/50">
                    <SidebarContent>
                        <div className="p-4 border-b border-border/50 group-data-[collapsible=icon]:p-2 transition-[padding] duration-300 ease-in-out">
                            <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center transition-all duration-300">
                                <div className="w-12 h-12 shrink-0 rounded-xl bg-primary flex items-center justify-center font-display font-bold text-primary-foreground text-xl shadow-glow transition-all duration-300 group-hover:scale-105">
                                    Z
                                </div>
                                <div className="flex flex-col overflow-hidden whitespace-nowrap transition-[width,opacity] duration-300 ease-in-out group-data-[collapsible=icon]:w-0 group-data-[collapsible=icon]:opacity-0">
                                    <h1 className="text-lg font-display font-semibold">Zordr</h1>
                                    <p className="text-xs text-muted-foreground">Partner Portal</p>
                                </div>
                            </div>
                        </div>

                        <SidebarGroup>
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    {MENU_ITEMS.filter(item => !item.roles || item.roles.includes(user?.role || 'PARTNER_STAFF')).map((item) => (
                                        <SidebarMenuItem key={item.id}>
                                            <SidebarMenuButton
                                                onClick={() => navigate(item.route)}
                                                isActive={activeTab === item.id}
                                                tooltip={item.label}
                                                className="h-12 data-[active=true]:bg-primary/10 data-[active=true]:text-primary transition-all duration-200"
                                            >
                                                <item.icon className="size-5" />
                                                <span className="font-medium">{item.label}</span>
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>

                    <SidebarFooter className="border-t border-border/50 p-2">
                        <div
                            className="w-full flex items-center gap-3 p-2 rounded-lg text-left hover:bg-muted cursor-pointer transition-colors"
                            onClick={() => navigate('/dashboard?tab=profile')}
                            role="button"
                            tabIndex={0}
                        >
                            <Avatar className="h-9 w-9 border border-border shrink-0">
                                <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                    {user?.avatar || "Z"}
                                </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col min-w-0 transition-[width,opacity] duration-300 ease-in-out group-data-[collapsible=icon]:w-0 group-data-[collapsible=icon]:opacity-0">
                                <span className="text-sm font-medium truncate">{user?.name || "Partner"}</span>
                                <span className="text-xs text-muted-foreground truncate">
                                    {user?.role === 'PARTNER_MANAGER' ? 'Manager' : user?.role === 'CHEF' ? 'Chef' : 'Staff'}
                                </span>
                            </div>
                        </div>
                    </SidebarFooter>
                </Sidebar>

                <div className="flex-1 flex flex-col w-full overflow-hidden">
                    <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
                        <div className="w-full px-4 sm:px-6 lg:px-8">
                            <div className="flex items-center justify-between h-16">
                                <div className="flex items-center gap-3">
                                    <SidebarTrigger />
                                    <div className="hidden sm:block h-6 w-px bg-border mx-2" />
                                    <h2 className="text-lg font-display font-medium text-foreground/80 capitalize">
                                        {activeTab}
                                    </h2>
                                </div>

                                <div className="flex items-center gap-4">
                                    <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-secondary/50 rounded-full border border-border/50 shadow-sm">
                                        <MapPin className="w-3.5 h-3.5 text-primary" />
                                        <span className="text-xs font-semibold text-foreground/80">
                                            {outlet ? `${outlet.campus} - ${outlet.name}` : "Loading..."}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-3 px-3 py-1.5 rounded-full border border-border/50 bg-accent/20">
                                        <Switch
                                            checked={isOutletOpen}
                                            onCheckedChange={handleToggleOpen}
                                            disabled={toggleStatusMutation.isPending}
                                            className="data-[state=checked]:bg-success scale-75"
                                        />
                                        <span className={`text-xs font-bold tracking-wide ${isOutletOpen ? "text-success" : "text-muted-foreground"}`}>
                                            {isOutletOpen ? "OPEN" : "CLOSE"}
                                        </span>
                                    </div>

                                    <NotificationsSheet />
                                </div>
                            </div>
                        </div>
                    </header>

                    <div className="flex-1 overflow-auto">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-7xl">
                            <div className="animate-fade-in">
                                <Outlet />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </SidebarProvider>
    );
};

export default DashboardLayout;
