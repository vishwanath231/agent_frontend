import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import { useWideScreen } from "@/hooks/use-media-query";

/**
 * App-shell UI state shared by the sidebar, top bar and mobile navigation: whether the sidebar is the icon rail
 * (persisted per browser) and whether the slide-out navigation is open.
 */
interface ShellState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
}

const ShellContext = createContext<ShellState | null>(null);
// Same key as the console's earlier sidebar, so a saved preference carries over ("false" = collapsed).
const STORAGE_KEY = "console.sidebar.open";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "false";
  } catch {
    return false;
  }
}

export function ShellStateProvider({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setCollapsed] = useState(readCollapsed);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const toggleSidebar = useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, String(c));
      } catch {
        /* storage unavailable: preference not persisted */
      }
      return !c;
    });
  }, []);

  const value = useMemo(
    () => ({ sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNavOpen }),
    [sidebarCollapsed, toggleSidebar, mobileNavOpen],
  );
  return <ShellContext value={value}>{children}</ShellContext>;
}

export function useShellState() {
  const state = use(ShellContext);
  if (!state) throw new Error("useShellState must be used inside ShellStateProvider");
  return state;
}

/**
 * Whether the main sidebar shows as the icon rail: by the menu button, or because the window is narrower than `lg`
 * (1024px), where the full menu opens as a slide-out instead.
 */
export function useSidebarRail() {
  const { sidebarCollapsed } = useShellState();
  const wide = useWideScreen();
  return sidebarCollapsed || !wide;
}
