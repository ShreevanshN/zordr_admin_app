import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { PartnerProvider } from "@/context/PartnerContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Finance from "./pages/Finance";
import Settings from "./pages/Settings";
import Reviews from "./pages/Reviews";
import NotFound from "./pages/NotFound";
import DashboardLayout from "./layouts/DashboardLayout";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

const queryClient = new QueryClient();

/**
 * Main Application Component
 * 
 * The root component of the Zordr Partner Portal. Sets up the application's
 * core infrastructure including:
 * - React Query for server state management
 * - PartnerContext for authentication and partner outlet data
 * - React Router for navigation
 * - Toast notifications (Shadcn UI)
 * 
 * Routes:
 * - `/` - Landing page with portal overview
 * - `/login` - Partner authentication
 * - `/dashboard` - Main partner dashboard with tabs (Orders, Analytics, Team, Profile)
 * - `/reviews` - Independent Reviews page via DashboardLayout
 * - `*` - 404 Not Found page
 */
const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <PartnerProvider> {/* Wrapped here */}
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/finance" element={<Finance />} />
                <Route path="/reviews" element={<Reviews />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </PartnerProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;