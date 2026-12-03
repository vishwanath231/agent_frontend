import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { RouteBreadcrumbs } from "./route-breadcrumbs";
import { GlobalSearch } from "./global-search";
import { NotificationBell } from "./notification-bell";
import { LiveIndicator, ModeIndicator } from "./system-status";
import { UserMenu } from "./user-menu";

export function AppTopbar() {
  return (
    <header className="sticky top-0 z-20 flex h-[var(--topbar-height)] shrink-0 items-center gap-3 border-b bg-card px-4">
      <SidebarTrigger className="size-9 text-subtle-foreground" aria-label="Toggle sidebar" />
      <Separator orientation="vertical" className="h-5!" />
      <div className="min-w-0 flex-1">
        <RouteBreadcrumbs />
      </div>
      <GlobalSearch />
      <div className="flex items-center gap-1">
        <ModeIndicator />
        <LiveIndicator />
        <NotificationBell />
        <Separator orientation="vertical" className="mx-1 h-5!" />
        <UserMenu />
      </div>
    </header>
  );
}
