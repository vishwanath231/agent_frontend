import { createContext, use, useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * Light / dark theme (display preference only). Light by default; the choice persists per browser and is applied as
 * `.dark` on <html>. "system" follows the OS. Pressing D outside a text field toggles it, and switching cross-fades
 * colours only (html.theme-transition, 260ms).
 */
export type ThemeChoice = "light" | "dark" | "system";
type Resolved = "light" | "dark";

const KEY = "app-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "dark" || v === "system" ? v : "light";
  } catch {
    return "light";
  }
}

function systemDark() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

function resolve(choice: ThemeChoice): Resolved {
  return choice === "system" ? (systemDark() ? "dark" : "light") : choice;
}

/** Sets the class before the first render, so a dark preference never flashes light. */
export function applyStoredTheme() {
  document.documentElement.classList.toggle("dark", resolve(readChoice()) === "dark");
}

interface ThemeState {
  theme: ThemeChoice;
  resolvedTheme: Resolved;
  setTheme: (t: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

function subscribeSystem(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const list = window.matchMedia(DARK_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>(readChoice);
  const osDark = useSyncExternalStore(subscribeSystem, systemDark, () => false);
  const resolvedTheme: Resolved = theme === "system" ? (osDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  const setTheme = useCallback((t: ThemeChoice) => {
    setThemeState(t);
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* storage unavailable: applies for this page only */
    }
  }, []);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme]);
  return (
    <ThemeContext value={value}>
      <ThemeHotkey />
      {children}
    </ThemeContext>
  );
}

export function useTheme() {
  const ctx = use(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/** Switches theme with a short colour-only cross-fade. */
export function useAnimatedThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  return useCallback(
    (next?: Resolved) => {
      const root = document.documentElement;
      root.classList.add("theme-transition");
      setTheme(next ?? (resolvedTheme === "dark" ? "light" : "dark"));
      window.setTimeout(() => root.classList.remove("theme-transition"), 260);
    },
    [resolvedTheme, setTheme],
  );
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

function ThemeHotkey() {
  const switchTheme = useAnimatedThemeSwitch();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== "d" && event.key !== "D") return;
      if (isTypingTarget(event.target)) return;
      // Not while a dialog, menu or listbox has focus: D may be a type-ahead key there.
      if (event.target instanceof HTMLElement && event.target.closest("[role=dialog],[role=menu],[role=listbox],[cmdk-root]")) return;
      switchTheme();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [switchTheme]);
  return null;
}
