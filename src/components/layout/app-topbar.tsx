import { useSyncExternalStore } from "react";
import { Maximize, Menu, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { RouteBreadcrumbs } from "./route-breadcrumbs";
import { GlobalSearch } from "./global-search";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";
import { useShellState } from "./shell-state";

/**
 * Header (h-14): menu button and breadcrumb on the left, notifications, full screen and the account menu on the right.
 * From `lg` it is three columns with the wide search bar centred in the middle one (equal side columns keep it centred);
 * below `lg` search is an icon before the right-hand buttons. Always `bg-surface` (white); a soft shadow appears once the
 * page under it scrolls.
 */
export function AppTopbar({ scrolled }: { scrolled: boolean }) {
  return (
    <header
      className={cn(
        "flex h-14 shrink-0 items-center gap-2 bg-surface px-3 transition-shadow duration-200 sm:gap-3 sm:px-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4",
        scrolled && "shadow-[0_1px_8px_-2px_rgb(15_23_42/0.12)]",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <SidebarToggle />
        <div className="flex min-w-0 flex-1 items-center">
          <RouteBreadcrumbs />
        </div>
      </div>
      <GlobalSearch />
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:justify-self-end">
        <span aria-hidden className="mx-1.5 hidden h-5 w-px shrink-0 self-center bg-border sm:block lg:hidden" />
        <NotificationBell />
        <FullscreenToggle />
        <UserMenu />
      </div>
    </header>
  );
}

/** Hamburger: on `lg` and up it switches the sidebar between full and icon rail; below `lg` it opens the slide-out. */
function SidebarToggle() {
  const { sidebarCollapsed, toggleSidebar, setMobileNavOpen } = useShellState();
  return (
    <>
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>
        <Menu aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:inline-flex"
        aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!sidebarCollapsed}
        onClick={toggleSidebar}
      >
        <Menu aria-hidden />
      </Button>
    </>
  );
}

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
}

/** Puts the console in full screen and takes it out again. */
function FullscreenToggle() {
  const active = useSyncExternalStore(subscribeFullscreen, () => Boolean(document.fullscreenElement), () => false);
  const label = active ? "Exit full screen" : "Enter full screen";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} onClick={toggleFullscreen} className="hidden sm:inline-flex">
          {active ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
