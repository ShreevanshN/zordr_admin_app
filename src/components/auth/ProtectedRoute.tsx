
import { Navigate, Outlet } from "react-router-dom";
import { usePartner } from "@/context/PartnerContext";
import { Loader2 } from "lucide-react";

/**
 * Protected Route Component
 * 
 * Ensures that routes wrapped by this component are only accessible
 * to authenticated users. Redirects unauthenticated users to /login.
 * Also handles the loading state while checking session persistence.
 */
const ProtectedRoute = () => {
    const { user, isLoading } = usePartner();

    if (isLoading) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Verifying session...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        // Redirct to login if not authenticated
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;
