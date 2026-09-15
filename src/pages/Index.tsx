import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { usePartner } from "@/context/PartnerContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowRight, BarChart3, Menu, ShoppingBag, TrendingUp, ShieldCheck, Zap } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();
  const { user } = usePartner();

  useEffect(() => {
    if (user) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      {/* Navbar */}
      <nav className="border-b border-border/40 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center font-display font-bold text-primary-foreground text-lg">Z</div>
            <span className="font-display font-bold text-xl tracking-tight">Zordr</span>
          </div>
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate("/login")}>Log In</Button>
            {/* <Button onClick={() => navigate("/login")}>Partner Sign Up</Button> */}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="container mx-auto px-4 pt-20 pb-32">
        <div className="text-center max-w-4xl mx-auto mb-20 animate-fade-in">
          <Badge className="mb-6 px-4 py-1 text-sm bg-secondary text-secondary-foreground hover:bg-secondary/80">
            Now available for Campuses
          </Badge>

          <h1 className="text-5xl md:text-7xl font-display font-bold mb-8 leading-[1.1] tracking-tight">
            The Operating System for <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-600">
              Modern Food Courts
            </span>
          </h1>

          <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
            Zordr helps you manage orders, sync menus instantly, and analyze sales data—all from one simple dashboard.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button
              size="lg"
              className="h-14 px-8 text-lg rounded-full shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
              onClick={() => navigate("/login")}
            >
              Get Started
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-14 px-8 text-lg rounded-full bg-background/50 backdrop-blur-sm"
            >
              View Demo
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-8 mb-20">
          <Card className="p-8 bg-gradient-to-br from-background to-secondary/20 border-border/50 hover:border-primary/30 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-display font-bold text-xl mb-3">Lightning Fast KOTs</h3>
            <p className="text-muted-foreground leading-relaxed">
              Orders pop up instantly. Auto-print Kitchen Order Tickets (KOT) and Packing slips without delay.
            </p>
          </Card>

          <Card className="p-8 bg-gradient-to-br from-background to-secondary/20 border-border/50 hover:border-primary/30 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Menu className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-display font-bold text-xl mb-3">Dynamic Menu</h3>
            <p className="text-muted-foreground leading-relaxed">
              Out of stock? Toggle items off instantly. Update prices and descriptions in real-time.
            </p>
          </Card>

          <Card className="p-8 bg-gradient-to-br from-background to-secondary/20 border-border/50 hover:border-primary/30 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <BarChart3 className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-display font-bold text-xl mb-3">Deep Insights</h3>
            <p className="text-muted-foreground leading-relaxed">
              Know your peak hours, best sellers, and customer retention rates with our analytics suite.
            </p>
          </Card>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border py-12 bg-card">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-primary flex items-center justify-center font-bold text-primary-foreground text-xs">Z</div>
              <span className="font-bold text-lg">Zordr</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2026 Zordr Inc. Built for speed.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${className}`}>
      {children}
    </span>
  );
}

export default Index;