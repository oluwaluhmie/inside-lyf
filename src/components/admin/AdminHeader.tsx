
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Settings } from "lucide-react";
import { AdminRole, ROLE_LABELS } from "@/types/adminRoles";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

interface AdminHeaderProps {
  userRole?: AdminRole;
  roleLabel?: string;
}

export default function AdminHeader({ userRole = 'super_admin', roleLabel }: AdminHeaderProps) {
  const displayRoleLabel = roleLabel || ROLE_LABELS[userRole];
  const [settingsOpen, setSettingsOpen] = useState(false);
  
  return (
    <>
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Admin Settings</DialogTitle>
          <DialogDescription>
            Configure your admin dashboard preferences and settings.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <h3 className="font-medium">Account Information</h3>
            <p className="text-sm text-muted-foreground">Role: {displayRoleLabel}</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-medium">Dashboard Preferences</h3>
            <p className="text-sm text-muted-foreground">Additional settings coming soon...</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    <header className="border-b border-border bg-card px-4 sm:px-6 py-4">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/" className="flex items-center">
              <img 
                src="/images/admin-logo.png" 
                alt="ILYF Logo" 
                className="h-6 sm:h-8 w-auto cursor-pointer hover:opacity-80 transition-opacity"
              />
            </Link>
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-white">Admin Dashboard</h1>
          </div>
          <Badge variant={userRole === 'super_admin' ? 'default' : 'secondary'} className="bg-primary/15 text-primary text-xs sm:text-sm">
            {displayRoleLabel}
          </Badge>
        </div>
        <Button 
          variant="outline" 
          size="icon"
          className="border-primary text-primary hover:bg-primary/10"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings className="w-4 h-4" />
        </Button>
      </div>
    </header>
    </>
  );
}
