import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Bell, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

const notifications = [
  {
    id: 1,
    sender: "Zordr Admin",
    title: "Platform Maintenance Scheduled",
    message: "We will be performing scheduled maintenance on Sunday at 2:00 AM. Services might be interrupted for 30 mins.",
    time: "2 hours ago",
    type: "info",
    read: false,
  },
  {
    id: 2,
    sender: "Zordr HQ",
    title: "New Policy Update",
    message: "We have updated our refund policy for partner cancellations. Please review the new terms in your dashboard.",
    time: "1 day ago",
    type: "alert",
    read: true,
  },
  {
    id: 3,
    sender: "Zordr Settlements",
    title: "Weekly Payout Processed",
    message: "Your payout for the week of Nov 10 - Nov 17 has been processed successfully.",
    time: "2 days ago",
    type: "success",
    read: true,
  },
];

const NotificationsSheet = () => {
  const unreadCount = notifications.filter(n => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "success": return <CheckCircle2 className="h-5 w-5 text-success" />;
      case "alert": return <AlertTriangle className="h-5 w-5 text-warning" />;
      default: return <Info className="h-5 w-5 text-primary" />;
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full animate-pulse" />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[380px] sm:w-[540px]">
        <SheetHeader className="mb-6">
          <SheetTitle className="flex items-center gap-2">
            Notifications
            {unreadCount > 0 && <Badge variant="secondary">{unreadCount} New</Badge>}
          </SheetTitle>
          <SheetDescription>
            Official updates and announcements from Zordr.
          </SheetDescription>
        </SheetHeader>
        
        <ScrollArea className="h-[calc(100vh-120px)] pr-4">
          <div className="space-y-4">
            {notifications.map((notification) => (
              <div 
                key={notification.id} 
                className={`p-4 rounded-lg border ${notification.read ? 'bg-background border-border/50' : 'bg-accent/20 border-primary/20'} transition-all hover:bg-accent/40`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-1">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-start">
                      <p className="text-xs font-bold text-primary uppercase tracking-wider">
                        {notification.sender}
                      </p>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {notification.time}
                      </span>
                    </div>
                    <h4 className="font-medium text-sm leading-none">{notification.title}</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {notification.message}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};

export default NotificationsSheet;