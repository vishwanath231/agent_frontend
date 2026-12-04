// Detail-page tab kept in the URL (`?tab=`) so notification links, redirects of retired routes and bookmarks open the
// right tab. The first allowed value is the default and is not written to the URL.
import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

export function useUrlTab<T extends string>(allowed: readonly T[], key = "tab"): [T, (v: string) => void] {
  const [sp, setSp] = useSearchParams();
  const raw = sp.get(key) as T | null;
  const tab = raw && allowed.includes(raw) ? raw : allowed[0];
  const set = useCallback(
    (v: string) =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (v === allowed[0]) next.delete(key);
          else next.set(key, v);
          return next;
        },
        { replace: true },
      ),
    [setSp, allowed, key],
  );
  return [tab, set];
}
