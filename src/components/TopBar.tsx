import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, ChevronDown, Menu, Building2, Calendar, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getCurrentUser } from "#/platform/auth/server/get-current-user";
import { signOutUser } from "#/platform/auth/server/auth-actions";

interface TopBarProps {
  title: string;
  subtitle?: string;
  onMenuClick?: () => void;
}

export default function TopBar({ title, subtitle, onMenuClick }: TopBarProps) {
  const [signingOut, setSigningOut] = useState(false);

  const { data: user } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => getCurrentUser(),
  });

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const branchLabel = user?.branchName ?? user?.tenantName ?? "All Branches";

  const handleSignOut = () => {
    setSigningOut(true);
    void signOutUser().finally(() => window.location.assign("/login"));
  };

  return (
    <header className="h-14 bg-white border-b border-border flex items-center px-4 gap-3 flex-shrink-0">
      {/* Mobile menu button */}
      <button
        onClick={onMenuClick}
        className="lg:hidden p-1.5 rounded-lg hover:bg-muted transition-colors"
      >
        <Menu className="w-5 h-5 text-muted-foreground" />
      </button>

      {/* Title */}
      <div className="flex-1 min-w-0">
        <h2
          className="text-base font-semibold text-foreground truncate leading-tight"
          style={{ fontFamily: "Sora, sans-serif" }}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
        )}
      </div>

      {/* Tenant / branch scope indicator */}
      <div className="hidden sm:flex items-center gap-2 h-8 px-3 rounded-lg border border-border text-xs">
        <Building2 className="w-3.5 h-3.5" style={{ color: "#2d8a9e" }} />
        <span className="hidden md:flex items-center gap-1.5">
          {user?.tenantName ? (
            <span className="font-semibold text-foreground">{user.tenantName}</span>
          ) : (
            <span className="font-medium text-foreground">{branchLabel}</span>
          )}
	          {user?.tenantName && user.branchName && (
	            <>
	              <span className="text-muted-foreground">·</span>
	              <span className="font-medium text-muted-foreground">{user.branchName}</span>
	            </>
	          )}
        </span>
      </div>

      {/* Date */}
      <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground">
        <Calendar className="w-3.5 h-3.5" />
        <span>{today}</span>
      </div>

      {/* Notifications */}
      <div className="relative">
        <Button variant="ghost" size="icon" className="h-8 w-8 relative">
          <Bell className="w-4 h-4 text-muted-foreground" />
          <Badge
            className="absolute -top-0.5 -right-0.5 w-4 h-4 p-0 flex items-center justify-center text-[10px] font-bold border-0"
            style={{ background: "#2d8a9e", color: "white" }}
          >
            5
          </Badge>
        </Button>
      </div>

      {/* User menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-lg hover:bg-muted px-2 py-1 transition-colors">
            <Avatar className="w-7 h-7">
              <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-xs font-semibold">
                {user?.initials ?? "··"}
              </AvatarFallback>
            </Avatar>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-foreground leading-tight">
                {user?.displayName ?? "Loading…"}
              </p>
              <p className="text-[10px] text-muted-foreground">{user?.roleLabel ?? ""}</p>
            </div>
            <ChevronDown className="hidden sm:block w-3 h-3 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="text-xs">
            <p className="font-semibold text-foreground">{user?.displayName ?? ""}</p>
            <p className="text-[11px] font-normal text-muted-foreground truncate">{user?.email ?? ""}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-sm">Profile Settings</DropdownMenuItem>
          <DropdownMenuItem className="text-sm">Activity Log</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-sm text-red-500"
            onSelect={(e) => {
              e.preventDefault();
              handleSignOut();
            }}
          >
            {signingOut ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" /> Signing out…
              </>
            ) : (
              "Sign Out"
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
