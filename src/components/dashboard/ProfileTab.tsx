import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, HelpCircle, Upload, CheckCircle2, Loader2, LogOut, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

import { toast } from "sonner";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { usePartner } from "@/context/PartnerContext";

const ProfileTab = () => {
    const { user, logout } = usePartner();
    const queryClient = useQueryClient();

    // Local state for controlled inputs
    const [formData, setFormData] = useState({
        contactPhone: "",
        location: "",
        image: ""
    });

    // Local state for Support Ticket
    const [ticketData, setTicketData] = useState({ type: "technical", description: "" });
    const [replyText, setReplyText] = useState("");

    // --- FETCH OUTLET DETAILS ---
    const { data: outlet, isLoading } = useQuery({
        queryKey: ['partnerOutlet', user?.outletId],
        queryFn: async () => {
            if (!user?.outletId) return null;
            const response = await apiFetch(`/outlets/${user.outletId}`);
            return response.data;
        },
        enabled: !!user?.outletId
    });

    // Sync state with fetched data
    useEffect(() => {
        if (outlet) {
            setFormData({
                contactPhone: outlet.contactPhone || "",
                location: outlet.location || "",
                image: outlet.image || ""
            });
        }
    }, [outlet]);

    // --- MUT ATIONS ---

    // Update Outlet Profile
    const updateProfileMutation = useMutation({
        mutationFn: (data: any) => apiFetch(`/outlets/${user?.outletId}`, { method: 'PUT', data }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['partnerOutlet'] });
        },
        onError: (err: any) => toast.error(err.message || "Failed to update profile")
    });

    // Fetch Support Tickets
    const { data: ticketsResponse, isLoading: ticketsLoading } = useQuery({
        queryKey: ['supportTickets'],
        queryFn: async () => {
            const response = await apiFetch('/support');
            return response.data;
        }
    });

    const tickets = ticketsResponse || [];
    const openTicketsCount = tickets.filter((t: any) => t.status === 'OPEN' || t.status === 'REPLIED').length;

    // --- MUTATIONS ---
    const createTicketMutation = useMutation({
        mutationFn: (data: any) => apiFetch('/support', { method: 'POST', data }),
        onSuccess: () => {
            toast.success("Support ticket created successfully");
            setTicketData({ type: "technical", description: "" });
            queryClient.invalidateQueries({ queryKey: ['supportTickets'] });
        },
        onError: (err: any) => toast.error("Failed to raise ticket")
    });

    // User Reply Mutation
    const userReplyMutation = useMutation({
        mutationFn: (data: { id: string, message: string }) => 
            apiFetch(`/support/${data.id}/reply`, { method: 'POST', data: { message: data.message } }),
        onSuccess: () => {
            toast.success("Reply sent");
            setReplyText("");
            queryClient.invalidateQueries({ queryKey: ['supportTickets'] });
        },
        onError: (err: any) => toast.error("Failed to send reply")
    });

    // --- HANDLERS ---

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        if (name === 'contactPhone') {
            const digits = value.replace(/\D/g, '').slice(0, 10);
            setFormData(prev => ({ ...prev, [name]: digits }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleAutoSave = (field: keyof typeof formData) => {
        if (!outlet) return;
        // @ts-ignore
        if (formData[field] === outlet[field]) return;

        // Strict 10-digit validation for phone
        if (field === 'contactPhone' && formData.contactPhone.length !== 10) {
            toast.error("Phone number must be exactly 10 digits.");
            // Revert local state to DB value
            setFormData(prev => ({ ...prev, contactPhone: outlet.contactPhone || "" }));
            return;
        }

        updateProfileMutation.mutate({ [field]: formData[field] });
    };

    const handleSupportSubmit = () => {
        if (!ticketData.description) {
            toast.error("Please describe your issue");
            return;
        }
        createTicketMutation.mutate({
            type: ticketData.type,
            description: ticketData.description,
            subject: `Partner Issue: ${ticketData.type} `
        });
    };

    const handleLogout = () => {
        // Delegate to PartnerContext.logout() which:
        // 1. Removes 'partnerAuthToken' and 'partnerUser' from localStorage
        // 2. Clears in-memory user state
        // 3. Does a hard window.location.href redirect to /login
        logout();
    };

    if (isLoading) return <div>Loading...</div>;

    return (
        <div className="space-y-6 max-w-6xl mx-auto animate-fade-in pb-10">
            <div className="flex flex-col lg:flex-row gap-6">

                {/* LEFT COLUMN */}
                <div className="flex-1 space-y-6">
                    {/* Personal Profile */}
                    <Card className="p-6 border-border/50 bg-gradient-to-br from-primary/5 to-transparent">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20">
                                <span className="text-2xl font-bold text-primary">{user?.name?.[0] || 'Z'}</span>
                            </div>
                            <div>
                                <h3 className="text-xl font-display font-bold">{user?.name || "Partner"}</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <Badge variant="secondary" className="capitalize">
                                        {user?.role === 'PARTNER_MANAGER' ? 'Manager' : user?.role === 'CHEF' ? 'Chef' : 'Staff'}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">{user?.phone}</span>
                                </div>
                            </div>
                        </div>
                        
                        <div className="space-y-4 pt-2 border-t border-border/50">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Account Status</span>
                                <span className="text-success font-medium">Active</span>
                            </div>
                        </div>
                    </Card>

                    {/* Outlet Profile */}
                    <Card className="p-6 border-border/50">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <Building2 className="h-5 w-5 text-primary" />
                                <h3 className="font-display font-semibold text-lg">Outlet Profile</h3>
                            </div>
                            {/* Saving Indicator */}
                            {user?.role === 'PARTNER_MANAGER' && (
                                <div className="h-6 flex items-center">
                                    {updateProfileMutation.isPending ? (
                                        <span className="flex items-center text-xs text-muted-foreground animate-pulse">
                                            <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Saving...
                                        </span>
                                    ) : updateProfileMutation.isSuccess ? (
                                        <span className="flex items-center text-xs text-success animate-fade-in">
                                            <CheckCircle2 className="h-3 w-3 mr-1" /> Saved
                                        </span>
                                    ) : null}
                                </div>
                            )}
                        </div>

                        <div className="grid gap-4">
                            <div className="grid gap-2">
                                <Label>Outlet Name</Label>
                                <Input defaultValue={outlet?.name} disabled className="bg-muted/50" />
                            </div>
                            <div className="grid gap-2">
                                <Label>Outlet Number</Label>
                                <Input defaultValue={outlet?.outletNumber || 'N/A'} disabled className="bg-muted/50" />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="contactPhone">Partner Manager</Label>
                                <Input
                                    id="contactPhone"
                                    name="contactPhone"
                                    type="tel"
                                    value={formData.contactPhone}
                                    onChange={handleInputChange}
                                    onBlur={() => handleAutoSave('contactPhone')}
                                    placeholder="Manager Contact Number"
                                    maxLength={10}
                                    disabled={user?.role !== 'PARTNER_MANAGER'}
                                    className={user?.role !== 'PARTNER_MANAGER' ? "bg-muted/50 cursor-not-allowed" : ""}
                                />
                                {user?.role === 'PARTNER_MANAGER' && (
                                    <p className="text-[10px] text-muted-foreground">Manager's 10-digit primary contact number</p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="location">Address</Label>
                                <Input
                                    id="location"
                                    name="location"
                                    value={formData.location}
                                    onChange={handleInputChange}
                                    onBlur={() => handleAutoSave('location')}
                                    placeholder="Enter outlet address"
                                    disabled={user?.role !== 'PARTNER_MANAGER'}
                                    className={user?.role !== 'PARTNER_MANAGER' ? "bg-muted/50 cursor-not-allowed" : ""}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label>Outlet Banner</Label>
                                <div className="space-y-3">
                                    <Input
                                        id="image"
                                        name="image"
                                        value={formData.image}
                                        onChange={handleInputChange}
                                        onBlur={() => handleAutoSave('image')}
                                        placeholder="Banner Image URL"
                                        disabled={user?.role !== 'PARTNER_MANAGER'}
                                        className={user?.role !== 'PARTNER_MANAGER' ? "bg-muted/50 cursor-not-allowed" : ""}
                                    />
                                    {formData.image && (
                                        <div className="relative h-40 w-full rounded-xl overflow-hidden border border-border shadow-sm">
                                            <img src={formData.image} alt="Outlet Banner" className="h-full w-full object-cover" />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </Card>

                    {/* Account Actions */}
                    <div className="pt-2">
                        <Button
                            variant="outline"
                            className="w-full border-destructive/20 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={handleLogout}
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Logout Session
                        </Button>
                    </div>
                </div>

                {/* RIGHT COLUMN */}
                <div className="flex-1 space-y-6">

                    {/* Partner Support */}
                    <Card className="p-6 border-border/50">
                        <div className="flex items-center gap-3 mb-4">
                            <HelpCircle className="h-5 w-5 text-primary" />
                            <h3 className="font-semibold text-lg">Partner Support</h3>
                        </div>

                        <div className="space-y-4">
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button variant="outline" className="w-full justify-between items-center group">
                                        <span className="flex items-center">Raise a New Ticket</span>
                                        <Badge variant={openTicketsCount > 0 ? "secondary" : "outline"} className="ml-2 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                            {openTicketsCount} Active
                                        </Badge>
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-[500px]">
                                    <DialogHeader>
                                        <DialogTitle className="flex items-center gap-2">
                                            <HelpCircle className="h-5 w-5 text-primary" />
                                            Raise Support Ticket
                                        </DialogTitle>
                                        <DialogDescription>
                                            Tell us what's wrong and our team will get back to you shortly.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4 py-4">
                                        <div className="space-y-2">
                                            <Label>Category</Label>
                                            <Select
                                                value={ticketData.type}
                                                onValueChange={(value) => setTicketData(prev => ({ ...prev, type: value }))}
                                            >
                                                <SelectTrigger className="w-full">
                                                    <SelectValue placeholder="Select issue type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="technical">Technical Issue</SelectItem>
                                                    <SelectItem value="payment">Payment/Settlement</SelectItem>
                                                    <SelectItem value="menu">Menu & Inventory</SelectItem>
                                                    <SelectItem value="other">Other Inquiry</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="description">Issue Description</Label>
                                            <Textarea
                                                id="description"
                                                placeholder="Please provide details so we can help you faster..."
                                                value={ticketData.description}
                                                onChange={(e) => setTicketData(prev => ({ ...prev, description: e.target.value }))}
                                                className="min-h-[120px] resize-none"
                                            />
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button 
                                            onClick={handleSupportSubmit} 
                                            disabled={createTicketMutation.isPending}
                                            className="w-full sm:w-auto"
                                        >
                                            {createTicketMutation.isPending ? (
                                                <>
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    Sending...
                                                </>
                                            ) : (
                                                "Submit Request"
                                            )}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>

                            <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-primary transition-colors h-11" asChild>
                                <a href="#" target="_blank">Read Partner Guidelines</a>
                            </Button>
                        </div>
                    </Card>

                    {/* Active Tickets List */}
                    <Card className="p-6 border-border/50">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <CheckCircle2 className="h-5 w-5 text-primary" />
                                <h3 className="font-semibold text-lg">My Support History</h3>
                            </div>
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Latest 5</span>
                        </div>

                        {ticketsLoading ? (
                            <div className="flex flex-col items-center py-10 gap-3">
                                <Loader2 className="h-6 w-6 text-primary animate-spin" />
                                <span className="text-sm text-muted-foreground">Loading history...</span>
                            </div>
                        ) : tickets.length === 0 ? (
                            <div className="text-center py-10 border-2 border-dashed border-border/40 rounded-xl">
                                <p className="text-sm text-muted-foreground">No support tickets found.</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {tickets.slice(0, 5).map((t: any) => (
                                    <div key={t.id} className="p-3 rounded-xl border border-border/40 bg-muted/20 hover:bg-muted/40 transition-colors">
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-xs font-bold uppercase tracking-tight text-foreground/80 truncate max-w-[150px]">
                                                {t.subject}
                                            </span>
                                            <Badge variant={t.status === 'OPEN' ? 'destructive' : t.status === 'REPLIED' ? 'default' : 'secondary'} className="text-[9px] h-4.5">
                                                {t.status}
                                            </Badge>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground line-clamp-1 mb-2">
                                            {t.messages?.[0]?.message || "No description"}
                                        </p>
                                        <div className="flex items-center justify-between mt-auto pt-2">
                                            <span className="text-[9px] text-muted-foreground">
                                                {new Date(t.createdAt).toLocaleDateString()} at {new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                            
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <Button variant="link" size="sm" className="h-4 p-0 text-[10px] text-primary">View Conversation</Button>
                                                </DialogTrigger>
                                                <DialogContent className="sm:max-w-[550px] max-h-[85vh] flex flex-col p-0">
                                                    <DialogHeader className="p-6 pb-2">
                                                        <DialogTitle className="flex items-center gap-2">
                                                            <MessageSquare className="h-5 w-5 text-primary" />
                                                            {t.subject}
                                                        </DialogTitle>
                                                        <DialogDescription className="flex items-center gap-2">
                                                            Ticket #{t.ticketNo || t.id.slice(0, 8)} • <Badge variant="outline" className="text-[10px] py-0">{t.status}</Badge>
                                                        </DialogDescription>
                                                    </DialogHeader>
                                                    
                                                    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 bg-muted/10 min-h-[300px]">
                                                        {(t.messages || []).map((msg: any, idx: number) => (
                                                            <div 
                                                                key={idx} 
                                                                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                                                            >
                                                                <div className={`max-w-[85%] p-3 rounded-2xl shadow-sm ${
                                                                    msg.sender === 'user' 
                                                                        ? 'bg-primary text-primary-foreground rounded-tr-none' 
                                                                        : 'bg-card text-card-foreground border border-border rounded-tl-none'
                                                                }`}>
                                                                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                                                                    <div className={`text-[10px] mt-1.5 opacity-70 flex justify-between gap-4 font-medium`}>
                                                                        <span>{msg.sender === 'user' ? 'You' : 'Zordr Support'}</span>
                                                                        <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>

                                                    <div className="p-6 pt-4 border-t bg-card">
                                                        {t.status !== 'CLOSED' && t.status !== 'RESOLVED' ? (
                                                            <div className="space-y-3">
                                                                <Textarea 
                                                                    placeholder="Type your follow-up message..."
                                                                    value={replyText}
                                                                    onChange={(e) => setReplyText(e.target.value)}
                                                                    className="min-h-[80px] resize-none text-sm"
                                                                />
                                                                <Button 
                                                                    className="w-full"
                                                                    disabled={!replyText || userReplyMutation.isPending}
                                                                    onClick={() => userReplyMutation.mutate({ id: t.id, message: replyText })}
                                                                >
                                                                    {userReplyMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                                                    Send Message
                                                                </Button>
                                                            </div>
                                                        ) : (
                                                            <div className="text-center py-2 bg-muted/30 rounded-lg">
                                                                <p className="text-sm text-muted-foreground italic">This ticket is marked as {t.status.toLowerCase()}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </DialogContent>
                                            </Dialog>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                </div>

            </div>
        </div>
    );
};

export default ProfileTab;
