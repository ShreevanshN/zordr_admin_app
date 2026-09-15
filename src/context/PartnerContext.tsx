import React, { createContext, useContext, useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

interface PartnerUser {
  id: string;
  name: string;
  role: "PARTNER_MANAGER" | "PARTNER_STAFF" | "CHEF";
  avatar: string;
  phone: string;
  outletId: string;
  notificationPreferences?: {
    newOrderSound?: boolean;
    reminderSound?: boolean;
    desktopNotifications?: boolean;
    autoRefreshInterval?: number;
  };
}

interface PartnerContextType {
  user: PartnerUser | null;
  login: (phone: string, otp: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const PartnerContext = createContext<PartnerContextType | undefined>(undefined);

/**
 * Partner Context Provider
 * 
 * Manages partner authentication state and provides partner user data
 * throughout the application.
 * 
 * Features:
 * - Phone + OTP based authentication
 * - Persistent login via localStorage
 * - Automatic session restoration on app load
 * - Partner outlet association (each partner manages one outlet)
 * 
 * @example
 * ```tsx
 * const { user, login, logout } = usePartner();
 * await login("1234567890", "123456");
 * ```
 */
export const PartnerProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<PartnerUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      const token = localStorage.getItem("partnerAuthToken");
      const savedUser = localStorage.getItem("partnerUser");
      if (token && savedUser) {
        try {
          setUser(JSON.parse(savedUser));
        } catch (error) {
          console.error("Failed to restore session - clearing storage:", error);
          localStorage.removeItem("partnerUser");
          localStorage.removeItem("partnerAuthToken");
        }
      }
      setIsLoading(false);
    };
    loadUser();
  }, []);

  const login = async (phone: string, otp: string) => {
    try {
      const data = await apiFetch("/auth/partner/login", {
        method: "POST",
        data: { phone, otp }
      });

      const userData: PartnerUser = {
        id: data.user.id,
        name: data.user.name,
        role: data.user.role,
        avatar: data.user.name.charAt(0).toUpperCase(),
        phone: data.user.phone,
        outletId: data.user.outletId
      };

      localStorage.setItem("partnerAuthToken", data.token);
      localStorage.setItem("partnerUser", JSON.stringify(userData));
      setUser(userData);
      toast.success(`Welcome back, ${userData.name}!`);
    } catch (error: any) {
      console.error("Login failed:", error);
      toast.error(error.message || "Login failed");
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem("partnerAuthToken");
    localStorage.removeItem("partnerUser");
    setUser(null);
    window.location.href = "/login";
  };

  return (
    <PartnerContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </PartnerContext.Provider>
  );
};

/**
 * Custom hook to access Partner Context
 * 
 * @throws {Error} If used outside of PartnerProvider
 * @returns {PartnerContextType} Partner context with user, login, logout, and isLoading
 */
export const usePartner = () => {
  const context = useContext(PartnerContext);
  if (!context) throw new Error("usePartner must be used within PartnerProvider");
  return context;
};
