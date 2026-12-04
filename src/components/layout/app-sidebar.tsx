import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NAV, matchScreen, showInNav, type NavSection, type ScreenDef } from "@/constants/screens";
import { useSystemInfo } from "@/hooks/use-system-info";
import { useWideScreen } from "@/hooks/use-media-query";
import { APP_NAME, APP_SUBTITLE, WORKSPACE_NAME } from "@/app/config/env";
import { useAuth } from "@/features/auth";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { useShellState, useSidebarRail } from "./shell-state";

/** Longest-prefix match so /sales/enquiries/ENQ-1 highlights "Enquiries", not "Overview", and /procurement/comparisons/CMP-1 "RFQs". */
export function activeScreenPath(pathname: string, screens: Pick<ScreenDef, "path" | "also">[]): string | null {
  return matchScreen(pathname, screens)?.screen.path ?? null;
}

/** The item pinned to the sidebar footer, under a hairline (design system: Settings). */
const FOOTER_PATH = "/platform/admin";

interface NavModel {
  sections: NavSection[];
  footer: ScreenDef | null;
  active: string | null;
}

/** Role-based: an item shows only if the user can open it (and, for dev-only items, only in development builds). */
function useNavModel(): NavModel | null {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const sys = useSystemInfo();
  if (!user) return null;
  const visible = NAV.map((s) => ({ ...s, screens: s.screens.filter((sc) => showInNav(sc, user.permissions, user.roles, sys.data?.env)) }));
  const footer = visible.flatMap((s) => s.screens).find((sc) => sc.path === FOOTER_PATH) ?? null;
  const sections = visible.map((s) => ({ ...s, screens: s.screens.filter((sc) => sc.path !== FOOTER_PATH) })).filter((s) => s.screens.length);
  const active = activeScreenPath(pathname, [...sections.flatMap((s) => s.screens), ...(footer ? [footer] : [])]);
  return { sections, footer, active };
}

/**
 * Desktop/tablet sidebar on the brand blue with the dot-wave backdrop: brand, grouped navigation and the pinned footer
 * item. Width animates between `w-64` and the `w-16` icon rail over 500ms. Hidden below `md` (the slide-out takes over).
 */
export function AppSidebar() {
  const rail = useSidebarRail();
  const model = useNavModel();
  if (!model) return null;
  return (
    <aside
      aria-label="Sidebar"
      data-collapsed={rail}
      className={cn(
        "relative isolate hidden shrink-0 flex-col overflow-hidden bg-sidebar text-sidebar-foreground transition-[width] duration-500 ease-jarvis md:flex",
        rail ? "w-16" : "w-64",
      )}
    >
      <SidebarBackdrop compact={rail} />
      <SidebarBrand rail={rail} />
      <PrimaryNav>
        <SidebarNav model={model} rail={rail} />
        <SidebarFooter model={model} rail={rail} />
      </PrimaryNav>
    </aside>
  );
}

/** Slide-out navigation below `lg`: a left sheet in the sidebar blue with full labels; closes on navigation. */
export function MobileNav() {
  const { mobileNavOpen, setMobileNavOpen } = useShellState();
  const wide = useWideScreen();
  const model = useNavModel();
  if (!model) return null;
  const close = () => setMobileNavOpen(false);
  return (
    <Sheet open={mobileNavOpen && !wide} onOpenChange={setMobileNavOpen}>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="isolate w-3/4 gap-0 overflow-hidden border-none bg-sidebar p-0 text-sidebar-foreground sm:max-w-sm lg:hidden"
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <SidebarBackdrop compact />
        <SidebarBrand rail={false} onNavigate={close} />
        <PrimaryNav>
          <SidebarNav model={model} rail={false} onNavigate={close} />
          <SidebarFooter model={model} rail={false} onNavigate={close} />
        </PrimaryNav>
      </SheetContent>
    </Sheet>
  );
}

/** The "Primary" navigation landmark: the grouped links and the pinned footer item (the brand link sits outside it). */
function PrimaryNav({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Primary" className="flex min-h-0 flex-1 flex-col">
      {children}
    </nav>
  );
}

/** Halftone dot wave along the bottom of the blue sidebar, fading out toward the top. */
function SidebarBackdrop({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-hidden
      data-slot="sidebar-backdrop"
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 -z-10 bg-[url('/dot-abstract.png')] mask-[linear-gradient(to_top,black_25%,transparent)] bg-bottom-left bg-no-repeat",
        compact ? "h-56 bg-bottom mask-[linear-gradient(to_top,black_35%,transparent)] bg-size-[100%_auto] opacity-60" : "h-72 bg-size-[18rem_18rem] opacity-80",
      )}
    />
  );
}

/** Logo lockup aligned to the top bar height (h-14), with a hairline under it. */
function SidebarBrand({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  return (
    <>
      <Link
        to="/"
        onClick={onNavigate}
        className={cn(
          "flex h-14 shrink-0 items-center gap-3 px-4 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset",
          rail && "justify-center px-0",
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white p-0.5 shadow-sm">
          <BrandMark className="size-full" />
        </span>
        {/* In the icon rail the name stays as the link's accessible text. */}
        <span className={cn("min-w-0 leading-tight", rail && "sr-only")}>
          <span className="block truncate text-[0.9375rem] font-semibold tracking-tight">{APP_NAME}</span>
          <span className="block truncate text-[0.6875rem] text-sidebar-muted">{WORKSPACE_NAME || APP_SUBTITLE}</span>
        </span>
      </Link>
      <div aria-hidden className={cn("mx-4 h-px shrink-0 bg-sidebar-border", rail && "mx-3")} />
    </>
  );
}

function SidebarNav({ model, rail, onNavigate }: { model: NavModel; rail: boolean; onNavigate?: () => void }) {
  return (
    <div className={cn("scrollbar-none min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4", rail && "px-2")}>
      {model.sections.map((section) => (
        <SidebarNavGroup key={section.id} section={section} active={model.active} rail={rail} onNavigate={onNavigate} />
      ))}
    </div>
  );
}

/**
 * One navigation section whose uppercase heading folds it away (height and opacity, 500ms; the chevron turns -90°).
 * In the icon rail the heading is dropped and every link shows; otherwise links indent `pl-3`. A section without a
 * label (the Approvals shortcut) is a plain list.
 */
function SidebarNavGroup({ section, active, rail, onNavigate }: { section: NavSection; active: string | null; rail: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(true);
  const items = (
    <ul className={cn("space-y-0.5", !rail && section.label && "pl-3")}>
      {section.screens.map((screen) => (
        <li key={screen.id}>
          <SidebarNavLink screen={screen} active={active === screen.path} rail={rail} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
  if (rail || !section.label) return <div>{items}</div>;
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-3 pb-2 text-[0.6875rem] font-semibold tracking-[0.08em] text-sidebar-muted uppercase outline-none hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring">
        {section.label}
        <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-500 ease-jarvis", !open && "-rotate-90")} />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        {items}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Sidebar link: translucent white chip with a sky icon when active; icon and a right tooltip in the rail. */
function SidebarNavLink({ screen, active, rail, onNavigate }: { screen: ScreenDef; active: boolean; rail: boolean; onNavigate?: () => void }) {
  const Icon = screen.icon;
  const link = (
    <Link
      to={screen.path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-lg text-[0.8125rem] font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        rail ? "mx-auto size-10 justify-center" : "h-9 gap-3 px-3",
        active ? "bg-sidebar-active text-sidebar-accent-foreground" : "text-sidebar-secondary hover:bg-sidebar-accent hover:text-sidebar-foreground",
      )}
    >
      <Icon aria-hidden strokeWidth={1.75} className={cn("size-[1.125rem] shrink-0", active ? "text-sidebar-primary" : "text-sidebar-foreground/70")} />
      <span className={cn("truncate", rail && "sr-only")}>{screen.label}</span>
    </Link>
  );
  if (!rail) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{screen.label}</TooltipContent>
    </Tooltip>
  );
}

/** Bottom of the sidebar: a hairline, then the pinned footer link (Settings). */
function SidebarFooter({ model, rail, onNavigate }: { model: NavModel; rail: boolean; onNavigate?: () => void }) {
  if (!model.footer) return null;
  return (
    <>
      <div aria-hidden className={cn("mx-4 h-px shrink-0 bg-sidebar-border", rail && "mx-3")} />
      <div className={cn("shrink-0 p-3", rail && "px-2")}>
        <SidebarNavLink screen={model.footer} active={model.active === model.footer.path} rail={rail} onNavigate={onNavigate} />
      </div>
    </>
  );
}
