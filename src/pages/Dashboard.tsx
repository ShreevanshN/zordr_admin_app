
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { usePartner } from "@/context/PartnerContext";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import OrdersTab from "@/components/dashboard/OrdersTab";
import MenuTab from "@/components/dashboard/MenuTab";
import InventoryTab from "@/components/dashboard/InventoryTab";
import AnalyticsTab from "@/components/dashboard/AnalyticsTab";
import OffersTab from "@/components/dashboard/OffersTab";
import TeamTab from "@/components/dashboard/TeamTab";
import ProfileTab from "@/components/dashboard/ProfileTab";

const Dashboard = () => {
  const [searchParams] = useSearchParams();
  const { user } = usePartner();
  const [activeTab, setActiveTab] = useState("orders");

  // Read tab from URL on mount/update
  useEffect(() => {
    const tabFromUrl = searchParams.get("tab");
    if (tabFromUrl) {
      setActiveTab(tabFromUrl);
    } else {
      setActiveTab("orders");
    }
  }, [searchParams]);

  // Outlet status is now handled in Layout, but we might need it for OrdersTab props
  // We can fetch it again (query cache handles it) or assume Layout passed it down?
  // React Query cache makes fetching it cheap (deduplicated).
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

  const renderContent = () => {
    const role = user?.role || 'PARTNER_STAFF';

    switch (activeTab) {
      case "orders": 
        return <OrdersTab isOpen={isOutletOpen} />;
      
      case "menu": 
        if (['PARTNER_MANAGER', 'PARTNER_STAFF'].includes(role)) return <MenuTab />;
        return <OrdersTab isOpen={isOutletOpen} />;
      
      case "inventory": 
        if (role === 'PARTNER_MANAGER') return <InventoryTab />;
        return <OrdersTab isOpen={isOutletOpen} />;
      
      case "analytics": 
        if (role === 'PARTNER_MANAGER') return <AnalyticsTab />;
        return <OrdersTab isOpen={isOutletOpen} />;
      
      case "offers": 
        if (role === 'PARTNER_MANAGER') return <OffersTab />;
        return <OrdersTab isOpen={isOutletOpen} />;
      
      case "team": 
        if (role === 'PARTNER_MANAGER') return <TeamTab />;
        return <OrdersTab isOpen={isOutletOpen} />;
      
      case "profile": 
        return <ProfileTab />;
      
      default: return <OrdersTab isOpen={isOutletOpen} />;
    }
  };

  return (
    <div className="w-full">
      {renderContent()}
    </div>
  );
};

export default Dashboard;