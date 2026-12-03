import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, LogOut, Palette, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SIDEBAR_THEMES, getSidebarArt, getSidebarTheme, setSidebarArt, setSidebarTheme, type SidebarTheme } from "@/app/config/sidebar-theme";
import { useAuth, useSignOut } from "@/features/auth";
import { roleLabel } from "@/constants/roles";
import { formatDate } from "@/utils/date";
import { UserAvatar } from "./user-avatar";

export function UserMenu() {
  const { user } = useAuth();
  const signOut = useSignOut();
  const [theme, setTheme] = useState<SidebarTheme>(getSidebarTheme);
  const [art, setArt] = useState(getSidebarArt);
  if (!user) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2.5 px-1.5 pr-2">
          <UserAvatar name={user.name} />
          <span className="hidden text-left leading-tight lg:grid">
            <span className="text-[13px] font-medium text-foreground">{user.name}</span>
            <span className="text-support text-muted-foreground">{user.roles.map(roleLabel).join(", ")}</span>
          </span>
          {/* The accessible name keeps the visible text (WCAG 2.5.3) and adds the purpose. */}
          <span className="sr-only">{user.name}, account menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <div className="text-[13px] font-medium">{user.name}</div>
          <div className="text-support text-muted-foreground">{user.email}</div>
          <div className="mt-2 flex flex-wrap gap-1">
            {user.roles.map((r) => (
              <span key={r} className="rounded bg-surface-secondary px-1.5 py-0.5 text-[11px] font-medium text-subtle-foreground">{roleLabel(r)}</span>
            ))}
          </div>
          {user.delegate_to && (
            <div className="mt-2 text-support text-muted-foreground">
              Approvals delegated to {user.delegate_to}
              {user.delegate_until ? ` until ${formatDate(user.delegate_until)}` : ""}
            </div>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link to="/platform/notifications"><Bell aria-hidden /> Notifications</Link>
          </DropdownMenuItem>
          {user.permissions.includes("approvals.decide") && (
            <DropdownMenuItem asChild>
              <Link to="/platform/approvals?tab=delegation"><UserCog aria-hidden /> Approval delegation</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><Palette aria-hidden /> Sidebar colour</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-44">
              <DropdownMenuRadioGroup value={theme} onValueChange={(v) => { setSidebarTheme(v as SidebarTheme); setTheme(v as SidebarTheme); }}>
                {SIDEBAR_THEMES.map((t) => (
                  <DropdownMenuRadioItem key={t.id} value={t.id} onSelect={(e) => e.preventDefault()}>
                    <span aria-hidden className="size-3.5 rounded-full border border-border" style={{ background: t.swatch }} />
                    {t.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked={art} onSelect={(e) => e.preventDefault()} onCheckedChange={(v) => { setSidebarArt(v); setArt(v); }}>
                Abstract background
              </DropdownMenuCheckboxItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut aria-hidden /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
