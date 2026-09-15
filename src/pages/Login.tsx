import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Phone, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { usePartner } from "@/context/PartnerContext";
import { apiFetch } from "@/lib/api";

const Login = () => {
  const navigate = useNavigate();
  const { login, user } = usePartner(); // Use Context
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      // Only redirect if explicitly on login page
      navigate("/dashboard", { replace: true });
    }
  }, [user, navigate]);

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length === 10) {
      setIsLoading(true);
      try {
        // Call Backend to Send OTP
        await apiFetch("/auth/send-otp", {
          method: "POST",
          data: { phone }
        });

        setStep("otp");
        toast.success("OTP sent to your phone");
      } catch (error: any) {
        console.error("Send OTP failed:", error);
        toast.error(error.message || "Failed to send OTP");
      } finally {
        setIsLoading(false);
      }
    } else {
      toast.error("Please enter a valid 10-digit phone number");
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length === 6) {
      setIsLoading(true);
      try {
        await login(phone, otp);
        navigate("/dashboard");
      } catch (error) {
        // Error is handled in context/toast
        setOtp("");
      } finally {
        setIsLoading(false);
      }
    } else {
      toast.error("Please enter valid OTP");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-warm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-8 items-center">
        {/* Left Side - Branding */}
        <div className="hidden lg:flex flex-col justify-center space-y-8 p-8 animate-fade-in">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center font-display font-bold text-primary-foreground text-4xl shadow-glow">
              Z
            </div>
            <div>
              <h1 className="text-5xl font-display font-bold tracking-tight">Zordr</h1>
              <p className="text-lg text-muted-foreground tracking-wide">Partner Ecosystem</p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-4xl font-display font-bold leading-tight text-foreground">
              Power Your <br />
              <span className="text-primary">Food Business</span>
            </h2>
            <p className="text-xl text-muted-foreground max-w-md leading-relaxed">
              The all-in-one platform for managing orders, menus, and payments in closed campus environments.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="p-4 rounded-xl bg-white/50 border border-white/20 shadow-sm backdrop-blur-sm">
              <div className="text-3xl font-display font-bold text-primary mb-1">0%</div>
              <div className="text-sm font-medium text-muted-foreground">Commission on Pickup</div>
            </div>
            <div className="p-4 rounded-xl bg-white/50 border border-white/20 shadow-sm backdrop-blur-sm">
              <div className="text-3xl font-display font-bold text-primary mb-1">T+1</div>
              <div className="text-sm font-medium text-muted-foreground">Fast Settlements</div>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <Card className="p-8 border-border shadow-xl animate-scale-in bg-card/95 backdrop-blur-xl">
          <div className="mb-8 text-center lg:text-left">
            <h3 className="text-2xl font-display font-bold mb-2">Partner Login</h3>
            <p className="text-muted-foreground">
              {step === 'phone'
                ? "Enter your registered mobile number"
                : "Enter the code sent to your device"}
            </p>
          </div>

          {step === "phone" ? (
            <form onSubmit={handleSendOTP} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className="pl-10 h-12 text-lg tracking-wide"
                    maxLength={10}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full h-12 text-base font-medium group" disabled={isLoading}>
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    Get OTP
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="otp" className="text-center block">Enter Verification Code</Label>
                <Input
                  id="otp"
                  type="text"
                  placeholder="• • • • • •"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="text-center text-2xl tracking-[0.5em] h-14 font-bold"
                  maxLength={6}
                  autoFocus
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground text-center mt-2">
                  Sent to +91 {phone}
                </p>
              </div>

              <div className="space-y-3">
                <Button type="submit" className="w-full h-12 text-base font-medium" disabled={isLoading}>
                  {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Verify & Login"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full h-10 text-sm"
                  onClick={() => setStep("phone")}
                  disabled={isLoading}
                >
                  Change Phone Number
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};

export default Login;