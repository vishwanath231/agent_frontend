// After a release, a tab still running the previous version asks for chunk files the new image no longer has (chunk
// names carry a content hash that changes every build). Reload once to load the new version; if loading fails again
// within a minute, show the error screen instead of reloading in a loop.
const KEY = "app.stale-chunk-reload";
const WINDOW_MS = 60_000;

/** A failed lazy import (Chrome, Firefox, Safari wording). */
export function isStaleChunkError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(msg);
}

/** Reloads the page at most once a minute. Returns false when a reload was already tried (or cannot be tracked). */
export function reloadForNewVersion(reload: () => void = () => window.location.reload(), now = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (now - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(now));
  } catch {
    return false; // no storage: never risk a reload loop
  }
  reload();
  return true;
}

/** Vite raises `vite:preloadError` when a lazy chunk cannot be loaded. */
export function installStaleChunkRecovery(): void {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewVersion()) event.preventDefault();
  });
}
