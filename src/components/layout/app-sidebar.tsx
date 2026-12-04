import { Link, useLocation } from "react-router-dom";
import { ChevronsUpDown, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NAV, matchScreen, showInNav, type ScreenDef } from "@/constants/screens";
import { useSystemInfo } from "@/hooks/use-system-info";
import { roleLabel } from "@/constants/roles";
import { APP_NAME, WORKSPACE_NAME } from "@/app/config/env";
import { useAuth, useSignOut } from "@/features/auth";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { initials } from "./user-avatar";

/** Longest-prefix match so /sales/enquiries/ENQ-1 highlights "Enquiries", not "Overview", and /procurement/comparisons/CMP-1 "RFQs". */
export function activeScreenPath(pathname: string, screens: Pick<ScreenDef, "path" | "also">[]): string | null {
  return matchScreen(pathname, screens)?.screen.path ?? null;
}

export function AppSidebar() {
  const { user } = useAuth();
  const signOut = useSignOut();
  const { pathname } = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const sys = useSystemInfo();
  const collapsed = state === "collapsed";
  if (!user) return null;
  // Role-based: an item shows only if the user can open it (and, for dev-only items, only in development builds).
  const sections = NAV.map((s) => ({ ...s, screens: s.screens.filter((sc) => showInNav(sc, user.permissions, user.roles, sys.data?.env)) })).filter((s) => s.screens.length);
  const active = activeScreenPath(pathname, sections.flatMap((s) => s.screens));

  return (
    <Sidebar collapsible="icon" aria-label="Primary">
      <SidebarHeader className="h-[60px] flex-row items-center gap-2.5 border-b border-sidebar-border px-3.5 py-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
        <BrandMark className="size-8 shrink-0" />
        <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
          <div className="truncate text-[14px] font-semibold text-sidebar-foreground">{APP_NAME}</div>
          <div className="truncate text-[12px] text-sidebar-muted">{WORKSPACE_NAME}</div>
        </div>
      </SidebarHeader>

      <SidebarContent className="scrollbar-sidebar py-2 group-data-[collapsible=icon]:[scrollbar-width:none] group-data-[collapsible=icon]:[&::-webkit-scrollbar]:hidden">
        {sections.map((section) => (
          <SidebarGroup key={section.id} className="px-2.5 py-1.5" aria-label={section.label ?? "Work queue"}>
            {section.label && <SidebarGroupLabel className="h-7 px-2.5 text-[11px] font-semibold tracking-[0.06em] text-sidebar-muted uppercase">{section.label}</SidebarGroupLabel>}
            {collapsed && <div aria-hidden className="mx-auto mb-1 h-px w-6 bg-sidebar-border first:hidden" />}
            <SidebarMenu className="gap-0.5">
              {section.screens.map((screen) => {
                const isActive = active === screen.path;
                const Icon = screen.icon;
                return (
                  <SidebarMenuItem key={screen.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={collapsed ? screen.label : undefined}
                      className={cn(
                        "relative text-sidebar-secondary hover:bg-sidebar-accent hover:text-sidebar-foreground",
                        "data-[active=true]:bg-sidebar-active data-[active=true]:text-sidebar-foreground",
                        "focus-visible:ring-sidebar-ring",
                      )}
                    >
                      <Link to={screen.path} aria-current={isActive ? "page" : undefined} aria-label={collapsed ? screen.label : undefined}>
                        {isActive && <span aria-hidden className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-sidebar-primary group-data-[collapsible=icon]:top-2.5 group-data-[collapsible=icon]:bottom-2.5" />}
                        <Icon aria-hidden className={cn(isActive ? "text-sidebar-primary" : "text-sidebar-muted")} />
                        <span className="group-data-[collapsible=icon]:hidden">{screen.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-1 border-t border-sidebar-border p-2.5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={toggleSidebar}
              tooltip={collapsed ? "Expand sidebar" : undefined}
              className="text-sidebar-secondary hover:bg-sidebar-accent hover:text-sidebar-foreground"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
              <span className="group-data-[collapsible=icon]:hidden">Collapse</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="h-12 text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent"
                  tooltip={collapsed ? `${user.name} · ${user.roles.map(roleLabel).join(", ")}` : undefined}
                  aria-label={collapsed ? `${user.name}, account menu` : undefined}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-sidebar-active text-[12px] font-semibold text-sidebar-foreground">{initials(user.name)}</span>
                  <span className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-[13px] font-medium">{user.name}</span>
                    <span className="truncate text-[12px] text-sidebar-muted">{user.roles.map(roleLabel).join(", ")}</span>
                  </span>
                  <ChevronsUpDown aria-hidden className="ml-auto size-4! text-sidebar-muted group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <div className="text-[13px] font-medium">{user.name}</div>
                  <div className="text-support text-muted-foreground">{user.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut aria-hidden /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
