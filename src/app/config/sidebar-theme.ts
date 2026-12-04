// Sidebar colour preference (display only). Stored per browser; applied as html[data-sidebar-theme].
export const SIDEBAR_THEMES = [
  { id: "slate", label: "Slate", swatch: "#1c252d" },
  { id: "navy", label: "Navy", swatch: "#141f4d" },
  { id: "graphite", label: "Graphite", swatch: "#18181b" },
  { id: "forest", label: "Forest", swatch: "#10302b" },
  { id: "plum", label: "Plum", swatch: "#2a1a3a" },
  { id: "light", label: "Light", swatch: "#ffffff" },
] as const;
export type SidebarTheme = (typeof SIDEBAR_THEMES)[number]["id"];

const KEY = "ui.sidebarTheme";
const isTheme = (v: unknown): v is SidebarTheme => SIDEBAR_THEMES.some((t) => t.id === v);

export function getSidebarTheme(): SidebarTheme {
  try {
    const v = localStorage.getItem(KEY);
    return isTheme(v) ? v : "slate";
  } catch {
    return "slate";
  }
}

export function applySidebarTheme(t: SidebarTheme = getSidebarTheme()) {
  if (t === "slate") delete document.documentElement.dataset.sidebarTheme;
  else document.documentElement.dataset.sidebarTheme = t;
}

export function setSidebarTheme(t: SidebarTheme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* storage unavailable: still apply for this page */
  }
  applySidebarTheme(t);
}

// Abstract background layer in the sidebar: off by default (plain slate, Stage 3 design review); a user can switch it on.
// Applied as html[data-sidebar-art="off"] when hidden.
const ART_KEY = "ui.sidebarArt";

export function getSidebarArt(): boolean {
  try {
    return localStorage.getItem(ART_KEY) === "on";
  } catch {
    return false;
  }
}

export function applySidebarArt(on: boolean = getSidebarArt()) {
  if (on) delete document.documentElement.dataset.sidebarArt;
  else document.documentElement.dataset.sidebarArt = "off";
}

export function setSidebarArt(on: boolean) {
  try {
    localStorage.setItem(ART_KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable: still apply for this page */
  }
  applySidebarArt(on);
}
