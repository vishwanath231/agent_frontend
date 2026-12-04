import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";

export interface ViewDef<V extends string = string> {
  value: V;
  label: string;
  /** Documented screen id this view now hosts (traceability, see docs/screen-coverage.md). Not shown. */
  screenId?: string;
  description?: string;
}

/**
 * The current list view, kept in the URL as `?view=` so a filtered work queue can be linked, bookmarked and reached from
 * redirects of retired routes (Stage 3). Unknown values fall back to the first view.
 */
export function useView<V extends string>(views: readonly ViewDef<V>[], key = "view"): [ViewDef<V>, (v: V) => void] {
  const [sp, setSp] = useSearchParams();
  const raw = sp.get(key);
  const current = views.find((v) => v.value === raw) ?? views[0];
  const set = useCallback(
    (v: V) =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (v === views[0].value) next.delete(key);
          else next.set(key, v);
          return next;
        },
        { replace: true },
      ),
    [setSp, views, key],
  );
  return [current, set];
}

/**
 * Saved views of one work queue (e.g. Quotations: Draft · Awaiting approval · …). Buttons with aria-pressed rather than a
 * tablist: a view filters the same table, it does not switch panels.
 */
export function ViewTabs<V extends string>({ views, value, onChange, label, className }: { views: readonly ViewDef<V>[]; value: V; onChange: (v: V) => void; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("mb-4 flex flex-wrap items-end gap-1 border-b", className)}>
      {views.map((v) => {
        const on = v.value === value;
        return (
          <button
            key={v.value}
            type="button"
            aria-pressed={on}
            title={v.description}
            data-screen-id={v.screenId}
            onClick={() => onChange(v.value)}
            className={cn(
              "-mb-px inline-flex h-9 items-center border-b-2 px-3 text-[13px] font-medium transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-t-md",
              on ? "border-primary text-foreground" : "border-transparent text-subtle-foreground hover:border-border-strong hover:text-foreground",
            )}
          >
            {v.label}
          </button>
        );
      })}
    </div>
  );
}
