
import {
    Package,
    ShoppingBag,
    BarChart3,
    Tag,
    Users,
    Wallet,
    Settings as SettingsIcon,
    Warehouse,
    Star,
} from "lucide-react";

export const MENU_ITEMS = [
    { id: "orders", label: "Orders", icon: Package, route: "/dashboard?tab=orders", roles: ['PARTNER_MANAGER', 'PARTNER_STAFF', 'CHEF'] },
    { id: "menu", label: "Menu", icon: ShoppingBag, route: "/dashboard?tab=menu", roles: ['PARTNER_MANAGER', 'PARTNER_STAFF'] },
    { id: "inventory", label: "Inventory", icon: Warehouse, route: "/dashboard?tab=inventory", roles: ['PARTNER_MANAGER'] },
    { id: "analytics", label: "Analytics", icon: BarChart3, route: "/dashboard?tab=analytics", roles: ['PARTNER_MANAGER'] },
    { id: "reviews", label: "Reviews", icon: Star, route: "/reviews", roles: ['PARTNER_MANAGER'] },
    { id: "offers", label: "Offers", icon: Tag, route: "/dashboard?tab=offers", roles: ['PARTNER_MANAGER'] },
    { id: "team", label: "Team", icon: Users, route: "/dashboard?tab=team", roles: ['PARTNER_MANAGER'] },
    { id: "finance", label: "Finance", icon: Wallet, route: "/finance", roles: ['PARTNER_MANAGER'] },
    { id: "settings", label: "Settings", icon: SettingsIcon, route: "/settings", roles: ['PARTNER_MANAGER'] },
];
