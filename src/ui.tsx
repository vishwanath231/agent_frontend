// Shared UI building blocks. Plain, dense, no gradients; every control is wired to real API calls by its page.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, errorText } from "./api";

// ---------- formatting (INR grouping, IST dates) ----------
export function inr(v: string | number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  return "₹ " + n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export function num(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : n.toLocaleString("en-IN", { maximumFractionDigits: 3 });
}
export function d(v: string | null | undefined): string {
  if (!v) return "—";
  const dt = new Date(v.length === 10 ? v + "T00:00:00+05:30" : v.endsWith("Z") || /[+-]\d\d:\d\d$/.test(v) ? v : v + "Z");
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}
export function dt(v: string | null | undefined): string {
  if (!v) return "—";
  const x = new Date(v.endsWith("Z") || /[+-]\d\d:\d\d$/.test(v) ? v : v + "Z");
  return x.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) + " IST";
}

// ---------- data hook ----------
export function useApi<T = any>(url: string | null, deps: unknown[] = []) {
  // One request per (url, extra deps, reload tick). Loading is derived (the result's key lags the wanted key), so the
  // effect never sets state synchronously; the previous data stays visible while a reload is in flight.
  const [tick, setTick] = useState(0);
  const key = url ? `${url}|${JSON.stringify(deps)}|${tick}` : null;
  const [result, setResult] = useState<{ key: string | null; data: T | null; error: string | null }>({
    key: null,
    data: null,
    error: null,
  });
  useEffect(() => {
    if (!key || !url) return;
    let live = true;
    api
      .get<T>(url)
      .then((r) => live && setResult({ key, data: r, error: null }))
      .catch((e) => live && setResult((prev) => ({ key, data: prev.data, error: errorText(e) })));
    return () => {
      live = false;
    };
  }, [key, url]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((d: T | null) => setResult((prev) => ({ ...prev, data: d })), []);
  return { data: result.data, error: result.error, loading: !!key && result.key !== key, reload, setData };
}

// ---------- layout ----------
export function Page({ title, actions, children, sub }: { title: string; actions?: ReactNode; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="p-4 max-w-[1400px]">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div>
          <h1>{title}</h1>
          {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
        </div>
        <div className="flex gap-2 flex-wrap justify-end">{actions}</div>
      </div>
      {children}
    </div>
  );
}

export function Section({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 rounded mb-3">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
        <h2>{title}</h2>
        <div className="flex gap-2">{actions}</div>
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-xs text-slate-500 py-0.5">{k}</dt>
          <dd className="py-0.5 break-words">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- state boxes ----------
export const Loading = () => <div className="text-slate-500 p-3">Loading…</div>;
export const Empty = ({ children = "Nothing here yet." }: { children?: ReactNode }) => (
  <div className="text-slate-500 p-3 text-center border border-dashed border-slate-200 rounded">{children}</div>
);
export const ErrorBox = ({ error }: { error: string | null }) =>
  error ? <div className="text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2 my-2">{error}</div> : null;
export const Notice = ({ children }: { children: ReactNode }) => (
  <div className="text-amber-900 bg-amber-50 border border-amber-200 rounded px-3 py-2 my-2">{children}</div>
);

export function Guard<T>({ q, children }: { q: { data: T | null; error: string | null; loading: boolean }; children: (d: T) => ReactNode }) {
  if (q.error) return <ErrorBox error={q.error} />;
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <Empty />;
  return <>{children(q.data)}</>;
}

// ---------- badges ----------
const TONES: Record<string, string> = {
  green: "bg-green-50 text-green-800 border-green-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-800 border-red-200",
  blue: "bg-blue-50 text-blue-800 border-blue-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  purple: "bg-violet-50 text-violet-800 border-violet-200",
};
const STATUS_TONE: Record<string, string> = {
  completed: "green", approved: "green", sent: "green", won: "green", confirmed: "green", accepted_for_comparison: "green",
  recommended: "green", selected: "green", received: "green", closed: "slate", open: "blue", pending: "amber", pending_approval: "amber",
  waiting: "amber", waiting_approval: "amber", needs_info: "amber", completed_with_gaps: "amber", conflict: "red", needs_review: "amber",
  rejected: "red", failed: "red", lost: "red", delayed: "red", blocked: "red", cancelled: "slate", expired: "slate",
  superseded: "slate", draft: "slate", running: "blue", in_progress: "blue", retry_wait: "amber", provisional: "amber", high: "red",
  medium: "amber", low: "green", dead_letter: "red",
};
export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  const t = tone || STATUS_TONE[String(children)] || "slate";
  return <span className={`inline-block border rounded px-1.5 py-px text-xs whitespace-nowrap ${TONES[t]}`}>{children}</span>;
}
export const Sim = ({ mode }: { mode?: string | null }) =>
  mode === "simulated" ? (
    <Badge tone="purple">
      <span title="Value from a development stub adapter, not a live system">Simulated</span>
    </Badge>
  ) : null;

// ---------- buttons ----------
export function Button({
  children, onClick, kind = "default", disabled, title, type = "button",
}: { children: ReactNode; onClick?: () => unknown; kind?: "default" | "primary" | "danger"; disabled?: boolean; title?: string; type?: "button" | "submit" }) {
  const [busy, setBusy] = useState(false);
  const cls = {
    default: "border-slate-300 bg-white hover:bg-slate-50 text-slate-800",
    primary: "border-blue-700 bg-blue-700 hover:bg-blue-800 text-white",
    danger: "border-red-700 bg-red-700 hover:bg-red-800 text-white",
  }[kind];
  return (
    <button
      type={type}
      title={title}
      disabled={disabled || busy}
      onClick={async () => {
        if (!onClick) return;
        setBusy(true);
        try {
          await onClick();
        } finally {
          setBusy(false);
        }
      }}
      className={`border rounded px-2.5 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed ${cls}`}
    >
      {busy ? "Working…" : children}
    </button>
  );
}

/** Runs an action, shows its error inline, and calls onDone on success. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<unknown>, ok?: string) => {
    setError(null);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg(ok);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  }, []);
  const view = (
    <>
      <ErrorBox error={error} />
      {msg && <div className="text-green-800 bg-green-50 border border-green-200 rounded px-3 py-2 my-2">{msg}</div>}
    </>
  );
  return { run, view, setError };
}

// ---------- searchable dropdown (controlled height) ----------
export type Opt = { value: string; label: string; hint?: string };
export function SearchSelect({
  options, value, onChange, placeholder = "Search…", disabled,
}: { options: Opt[]; value: string | null; onChange: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const sel = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return options.filter((o) => !s || `${o.value} ${o.label} ${o.hint || ""}`.toLowerCase().includes(s)).slice(0, 200);
  }, [q, options]);
  return (
    <div className="relative min-w-56" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className="w-full text-left border border-slate-300 rounded px-2 py-1 bg-white disabled:opacity-50"
      >
        {sel ? (
          <span>
            {sel.label} <span className="text-slate-400 text-xs">{sel.value}</span>
          </span>
        ) : (
          <span className="text-slate-400">Select…</span>
        )}
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full min-w-72 bg-white border border-slate-300 rounded shadow">
          <input autoFocus className="w-full border-0 border-b rounded-none" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="max-h-56 overflow-auto" role="listbox">
            {filtered.length === 0 && <li className="px-2 py-1 text-slate-400">No match</li>}
            {filtered.map((o) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                  setQ("");
                }}
                className={`px-2 py-1 cursor-pointer hover:bg-blue-50 ${o.value === value ? "bg-blue-50" : ""}`}
              >
                <div>{o.label}</div>
                <div className="text-xs text-slate-400">
                  {o.value}
                  {o.hint ? ` · ${o.hint}` : ""}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ---------- table with text filter ----------
export type Col<T> = { key: string; label: string; render?: (r: T) => ReactNode; className?: string };
export function DataTable<T extends Record<string, any>>({
  rows, cols, filter = true, empty, rowKey = "id",
}: { rows: T[]; cols: Col<T>[]; filter?: boolean; empty?: ReactNode; rowKey?: string }) {
  const [q, setQ] = useState("");
  const shown = useMemo(
    () => (q ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase())) : rows),
    [rows, q],
  );
  return (
    <div>
      {filter && rows.length > 5 && (
        <input className="mb-2 w-72" placeholder="Filter rows…" value={q} onChange={(e) => setQ(e.target.value)} />
      )}
      {shown.length === 0 ? (
        <Empty>{empty || "No records."}</Empty>
      ) : (
        <div className="overflow-auto bg-white border border-slate-200 rounded">
          <table>
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c.key} className={c.className}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={String(r[rowKey] ?? i)} className="hover:bg-slate-50">
                  {cols.map((c) => (
                    <td key={c.key} className={c.className}>
                      {c.render ? c.render(r) : r[c.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Json({ value }: { value: unknown }) {
  return (
    <pre className="text-xs bg-slate-50 border border-slate-200 rounded p-2 overflow-auto max-h-80 whitespace-pre-wrap">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 bg-black/30 z-30 flex items-start justify-center pt-20" onMouseDown={onClose}>
      <div className="bg-white rounded border border-slate-300 w-[560px] max-w-[95vw]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center px-3 py-2 border-b">
          <h2>{title}</h2>
          <button className="text-slate-500 px-2" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  // Wrapping <label> associates the text with its control for screen readers and click-to-focus.
  return (
    <label className="flex flex-col gap-0.5 mb-2">
      <span className="text-xs text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-1 border-b border-slate-200 mb-3">
      {tabs.map(([k, l]) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className={`px-3 py-1.5 -mb-px border-b-2 ${value === k ? "border-blue-700 text-blue-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
