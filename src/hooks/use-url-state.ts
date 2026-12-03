// Filters persisted in the URL query string so views are shareable and survive reloads and SSE refreshes.
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

export function useUrlState<K extends string>(keys: readonly K[]) {
  const [sp, setSp] = useSearchParams();
  const values = useMemo(() => Object.fromEntries(keys.map((k) => [k, sp.get(k) ?? ""])) as Record<K, string>, [sp, keys]);
  const set = useCallback(
    (patch: Partial<Record<K, string | null>>) => {
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch) as [K, string | null | undefined][]) {
            if (v === null || v === undefined || v === "") next.delete(k);
            else next.set(k, v);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSp],
  );
  return [values, set] as const;
}
