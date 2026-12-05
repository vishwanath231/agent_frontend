import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, KeyRound, LogOut, Moon, Sun, UserCog } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAnimatedThemeSwitch, useTheme } from "@/app/providers/theme-provider";
import { useAuth, useSignOut } from "@/features/auth";
import { ChangePasswordDialog } from "@/features/auth/components/change-password-dialog";
import { roleLabel } from "@/constants/roles";
import { formatDate } from "@/utils/date";
import { UserAvatar } from "./user-avatar";

/**
 * Account menu: orange initials avatar trigger; a `w-72` menu with a brand-blue identity header (name, email, role pills)
 * over the sidebar's halftone dot art, the console's links, the light/dark switch, and sign out under a separator.
 */
export function UserMenu() {
  const { user } = useAuth();
  const signOut = useSignOut();
  const { resolvedTheme } = useTheme();
  const switchTheme = useAnimatedThemeSwitch();
  const [pwOpen, setPwOpen] = useState(false);
  if (!user) return null;
  const dark = resolvedTheme === "dark";
  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${user.name}, account menu`}
        className="grid size-9 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <UserAvatar name={user.name} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72 p-0">
        <div className="relative isolate flex items-center gap-3 overflow-hidden bg-sidebar px-4 py-4 text-sidebar-foreground">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-44 bg-[url('/dot-abstract.png')] bg-size-[11rem_11rem] bg-right bg-no-repeat opacity-70 mask-[linear-gradient(to_left,black_35%,transparent)]"
          />
          <UserAvatar name={user.name} className="size-10 text-sm ring-2 ring-white/25" />
          <div className="min-w-0 leading-snug">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-white/75">{user.email}</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {user.roles.map((r) => (
                <span key={r} className="inline-block rounded-full bg-white/15 px-2 py-px text-[0.6875rem] font-medium text-white ring-1 ring-white/20">
                  {roleLabel(r)}
                </span>
              ))}
            </div>
            {user.delegate_to && (
              <p className="mt-1 text-xs text-white/75">
                Approvals delegated to {user.delegate_to}
                {user.delegate_until ? ` until ${formatDate(user.delegate_until)}` : ""}
              </p>
            )}
          </div>
        </div>
        <DropdownMenuGroup className="p-1.5">
          <DropdownMenuItem asChild>
            <Link to="/platform/notifications"><Bell aria-hidden /> Notifications</Link>
          </DropdownMenuItem>
          {user.permissions.includes("approvals.decide") && (
            <DropdownMenuItem asChild>
              <Link to="/platform/approvals?tab=delegation"><UserCog aria-hidden /> Approval delegation</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setPwOpen(true)}>
            <KeyRound aria-hidden /> Change password
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => switchTheme()}>
            {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
            {dark ? "Switch to light theme" : "Switch to dark theme"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="my-0" />
        <DropdownMenuGroup className="p-1.5">
          <DropdownMenuItem onSelect={() => void signOut()}>
            <LogOut aria-hidden /> Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
    <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </>
  );
}
