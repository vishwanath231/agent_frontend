import { Suspense, useCallback, useState } from "react";
import { Outlet, useLocation, useNavigation } from "react-router-dom";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { EmergencyStopBanner } from "@/components/layout/system-status";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { RouteProgress } from "@/components/feedback/route-progress";
import { Page } from "@/components/layout/page";
import { RouteErrorBoundary } from "@/app/errors/route-error-boundary";

const SIDEBAR_KEY = "console.sidebar.open";
const readSidebar = () => {
  try {
    return localStorage.getItem(SIDEBAR_KEY) !== "false";
  } catch {
    return true;
  }
};

function skeletonFor(path: string) {
  if (path === "/sales" || path === "/procurement" || path === "/platform/agents") return "dashboard" as const;
  return path.split("/").filter(Boolean).length > 2 ? ("detail" as const) : ("table" as const);
}

/** The persistent shell. Sidebar and topbar stay mounted; only the outlet swaps (and suspends) per route. */
export function AppLayout() {
  const [open, setOpenState] = useState(readSidebar);
  const setOpen = useCallback((v: boolean) => {
    setOpenState(v);
    try {
      localStorage.setItem(SIDEBAR_KEY, String(v));
    } catch {
      /* storage unavailable: preference not persisted */
    }
  }, []);
  const { pathname } = useLocation();
  const navigation = useNavigation();
  return (
    <SidebarProvider open={open} onOpenChange={setOpen} className="h-svh overflow-hidden">
      <a href="#main" className="sr-only z-50 rounded-md bg-card px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <AppSidebar />
      <SidebarInset className="min-w-0 overflow-hidden">
        <AppTopbar />
        {navigation.state === "loading" && <RouteProgress />}
        <EmergencyStopBanner />
        <main id="main" tabIndex={-1} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto outline-none">
          <RouteErrorBoundary key={pathname}>
            <Suspense fallback={<SuspenseFallback variant={skeletonFor(pathname)} />}>
              <Outlet />
            </Suspense>
          </RouteErrorBoundary>
        </main>
      </SidebarInset>
    </SidebarProvider>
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
