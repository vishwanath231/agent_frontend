import { useCallback, useSyncExternalStore } from "react";

/** Tailwind's `lg` breakpoint: wide enough for the full sidebar beside a page. */
export const WIDE_SCREEN_QUERY = "(min-width: 64rem)";

/** Whether the CSS media `query` matches, kept up to date as the window resizes. */
export function useMediaQuery(query: string, fallback: boolean) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== "function") return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => (typeof window.matchMedia === "function" ? window.matchMedia(query).matches : fallback),
    () => fallback,
  );
}

/** Whether the window is at least `lg` wide. */
export function useWideScreen() {
  return useMediaQuery(WIDE_SCREEN_QUERY, true);
}
