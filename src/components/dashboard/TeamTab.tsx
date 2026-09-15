import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Plus, MoreVertical, Phone, Shield, Edit2, Trash2, Clock } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { usePartner } from "@/context/PartnerContext";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDistanceToNow } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Category {
  id: string;
  name: string;
}

interface TeamMember {
  id: string;
  name: string;
  role: string;
  phone: string;
  isActive: boolean;
  lastActiveAt?: string;
  assignedCategories?: Category[];
}

const TeamTab = () => {
  const { user } = usePartner();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState<string>("PARTNER_STAFF");

  // --- FETCH CATEGORIES ---
  const { data: categories = [] } = useQuery({
    queryKey: ['categories', user?.outletId],
    queryFn: async () => {
      const response = await apiFetch(`/categories${user?.outletId ? `?outletId=${user.outletId}` : ''}`);
      return response.data || [];
    },
    enabled: !!user?.outletId
  });

  // --- FETCH TEAM ---
  const { data: team = [], isLoading } = useQuery({
    queryKey: ['partnerTeam'],
    queryFn: async () => {
      const response = await apiFetch('/team');
      return response.data;
    }
  });

  // --- ADD/EDIT MEMBER MUTATION ---
  const memberMutation = useMutation({
    mutationFn: (data: any) => {
        if (editingMember) {
            return apiFetch(`/team/${editingMember.id}`, { method: 'PUT', data });
        }
        return apiFetch('/team', { method: 'POST', data });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerTeam'] });
      toast.success(editingMember ? "Member updated" : "Member added");
      setIsAddOpen(false);
      setEditingMember(null);
    },
    onError: (err: any) => toast.error(err.message || "Operation failed")
  });

  // --- REMOVE MEMBER MUTATION ---
  const removeMemberMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/team/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partnerTeam'] });
      toast.success("Team member removed");
    },
    onError: (err: any) => toast.error(err.message || "Failed to remove member")
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const phone = formData.get('phone') as string;

    if (!/^\d{10}$/.test(phone)) {
        toast.error("Phone number must be exactly 10 digits.");
        return;
    }

    memberMutation.mutate({
      name: formData.get('name'),
      phone,
      role: selectedRole,
      assignedCategoryIds: selectedRole === "PARTNER_STAFF" ? selectedCategoryIds : [],
    });
  };

  const openEdit = (member: TeamMember) => {
    setEditingMember(member);
    setSelectedCategoryIds(member.assignedCategories?.map(c => c.id) || []);
    setSelectedRole(member.role);
    setIsAddOpen(true);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="font-display font-semibold text-xl">Team Members</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your outlet staff, roles, and activity.
          </p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={(open) => {
            setIsAddOpen(open);
            if (!open) setEditingMember(null);
        }}>
          <DialogTrigger asChild>
            <Button className="group" onClick={() => {
                setEditingMember(null);
                setSelectedCategoryIds([]);
                setSelectedRole("PARTNER_STAFF");
            }}>
              <Plus className="h-4 w-4 mr-2 transition-transform group-hover:rotate-90" />
              Add Member
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>{editingMember ? "Edit Member Details" : "Add New Team Member"}</DialogTitle>
                <DialogDescription>
                  {editingMember ? "Update your staff's profile and permissions." : "Create a new account for your staff."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input 
                    id="name" 
                    name="name" 
                    placeholder="e.g. Rahul Sharma" 
                    defaultValue={editingMember?.name || ""} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input 
                    id="phone" 
                    name="phone" 
                    type="tel"
                    placeholder="e.g. 9876543210" 
                    defaultValue={editingMember?.phone || ""} 
                    maxLength={10}
                    required 
                    onInput={(e) => {
                        e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
                    }}
                  />
                  <p className="text-[10px] text-muted-foreground">Exactly 10 digits required.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Select 
                    name="role" 
                    value={selectedRole} 
                    onValueChange={setSelectedRole}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PARTNER_MANAGER">
                        <div className="flex flex-col text-left">
                          <span className="font-medium">Manager</span>
                          <span className="text-[10px] text-muted-foreground">Full access to all pages</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="PARTNER_STAFF">
                        <div className="flex flex-col text-left">
                          <span className="font-medium">Staff</span>
                          <span className="text-[10px] text-muted-foreground">Access to Orders & Menu</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="CHEF">
                        <div className="flex flex-col text-left">
                          <span className="font-medium">Chef</span>
                          <span className="text-[10px] text-muted-foreground">Access to Orders only</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {selectedRole === 'PARTNER_STAFF' && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Assigned Categories</Label>
                    <p className="text-[10px] text-muted-foreground -mt-1">Staff will only see KOTs containing these categories.</p>
                    <div className="grid grid-cols-2 gap-2 max-h-[150px] overflow-y-auto p-2 border rounded-md">
                      {categories.map((cat: Category) => (
                        <div key={cat.id} className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={`cat-${cat.id}`}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                            checked={selectedCategoryIds.includes(cat.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedCategoryIds(prev => [...prev, cat.id]);
                              } else {
                                setSelectedCategoryIds(prev => prev.filter(id => id !== cat.id));
                              }
                            }}
                          />
                          <Label htmlFor={`cat-${cat.id}`} className="text-sm cursor-pointer">{cat.name}</Label>
                        </div>
                      ))}
                      {categories.length === 0 && <p className="text-xs text-muted-foreground col-span-2">No categories found</p>}
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={memberMutation.isPending}>
                  {memberMutation.isPending ? "Saving..." : (editingMember ? "Save Changes" : "Add Member")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {team.map((member: TeamMember) => (
          <Card key={member.id} className="p-6 border-border/50 hover:shadow-md transition-all group relative overflow-hidden">
            {/* Background pattern for active status */}
            {member.isActive && (
              <div className="absolute top-0 right-0 w-16 h-16 -mr-8 -mt-8 bg-success/5 rounded-full blur-xl" />
            )}
            
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12 border-2 border-background ring-2 ring-border shadow-sm">
                  <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${member.name}`} />
                  <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div>
                  <h4 className="font-semibold group-hover:text-primary transition-colors">{member.name}</h4>
                  <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full w-fit mt-1 bg-primary/10 text-primary`}>
                    <Shield className="h-3 w-3" />
                    {member.role === 'PARTNER_MANAGER' ? 'Manager' : member.role === 'CHEF' ? 'Chef' : 'Staff'}
                  </div>
                </div>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => openEdit(member)}>
                    <Edit2 className="h-3.5 w-3.5 mr-2" />
                    Edit Details
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                    onClick={() => {
                      if (confirm("Remove this member? This action cannot be undone.")) removeMemberMutation.mutate(member.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                    Remove Member
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {member.assignedCategories && member.assignedCategories.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-4">
                {member.assignedCategories.map(cat => (
                  <Badge key={cat.id} variant="secondary" className="text-[9px] font-normal py-0 px-2 bg-muted/50">
                    {cat.name}
                  </Badge>
                ))}
              </div>
            )}

            <div className="space-y-4 pt-2">
              <div className="flex flex-col gap-2 p-3 rounded-lg bg-muted/50 border border-border/50">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Phone className="h-3 w-3" /> Contact
                  </span>
                  <span className="font-medium">{member.phone}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="h-3 w-3" /> Last Active
                  </span>
                  <span className="font-medium">
                    {member.lastActiveAt 
                      ? formatDistanceToNow(new Date(member.lastActiveAt), { addSuffix: true })
                      : "Never"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full ${member.isActive ? "bg-success animate-pulse" : "bg-muted"}`} />
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {member.isActive ? "Currently Active" : "Inactive"}
                  </span>
                </div>
                <Badge variant={member.isActive ? "default" : "secondary"} className={member.isActive ? "bg-success hover:bg-success/90 text-[10px] px-2" : "text-[10px] px-2"}>
                  {member.isActive ? "Online" : "Offline"}
                </Badge>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default TeamTab;