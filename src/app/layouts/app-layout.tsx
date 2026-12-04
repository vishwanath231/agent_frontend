import { Suspense } from "react";
import { Outlet, useLocation, useNavigation } from "react-router-dom";
import { AppSidebar, MobileNav } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { ShellStateProvider } from "@/components/layout/shell-state";
import { useShellHeader } from "@/components/layout/use-shell-header";
import { EmergencyStopBanner } from "@/components/layout/system-status";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { RouteProgress } from "@/components/feedback/route-progress";
import { Page } from "@/components/layout/page";
import { RouteErrorBoundary } from "@/app/errors/route-error-boundary";

function skeletonFor(path: string) {
  if (path === "/sales" || path === "/procurement" || path === "/platform/agents") return "dashboard" as const;
  return path.split("/").filter(Boolean).length > 2 ? ("detail" as const) : ("table" as const);
}

/**
 * The persistent shell: blue sidebar (full or icon rail) on desktop, slide-out navigation below `lg`, and a top bar
 * floating over the full-height content column (white; it gains a soft shadow once the page scrolls). Only the outlet swaps
 * (and suspends) per route; each page fades up on navigation.
 */
export function AppLayout() {
  return (
    <ShellStateProvider>
      <Shell />
    </ShellStateProvider>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const { columnRef, headerRef, scrolled } = useShellHeader();
  return (
    <div className="flex h-svh overflow-hidden bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AppSidebar />
      <MobileNav />
      <div ref={columnRef} className="relative flex min-w-0 flex-1 flex-col [--shell-top:3.5rem]">
        {navigation.state === "loading" && <RouteProgress />}
        <div ref={headerRef} className="absolute inset-x-0 top-0 z-30">
          <AppTopbar scrolled={scrolled} />
          <EmergencyStopBanner />
        </div>
        {/* The page scrolls here; its top padding keeps it clear of the floating bar until it scrolls up under it. */}
        <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-(--shell-top) outline-none">
          <div key={pathname} className="flex flex-1 animate-fade-up flex-col">
            <RouteErrorBoundary key={pathname}>
              <Suspense fallback={<SuspenseFallback variant={skeletonFor(pathname)} />}>
                <Outlet />
              </Suspense>
            </RouteErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}

function SuspenseFallback({ variant }: { variant: "table" | "dashboard" | "detail" }) {
  return (
    <>
      <RouteProgress />
      <Page>
        <PageSkeleton variant={variant} />
      </Page>
    </>
  );
}
