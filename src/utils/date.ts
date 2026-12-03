// Times are ISO-8601 UTC in the API and shown in IST (P-02 §4). Business dates (YYYY-MM-DD) are IST calendar dates.

const TZ = "Asia/Kolkata";

function parse(v: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T00:00:00+05:30`);
  if (/[zZ]$|[+-]\d\d:\d\d$/.test(v)) return new Date(v);
  return new Date(`${v}Z`);
}

const parts = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts }).formatToParts(d).map((p) => [p.type, p.value]));

/** 07-Dec-2026 */
export function formatDate(v: string | null | undefined): string {
  if (!v) return "—";
  const d = parse(v);
  if (Number.isNaN(d.getTime())) return v;
  const p = parts(d, { day: "2-digit", month: "short", year: "numeric" });
  return `${p.day}-${p.month}-${p.year}`;
}

/** 07-Dec 09:12 (IST implied by column headers) */
export function formatDateTimeShort(v: string | null | undefined): string {
  if (!v) return "—";
  const d = parse(v);
  if (Number.isNaN(d.getTime())) return v;
  const p = parts(d, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  return `${p.day}-${p.month} ${p.hour}:${p.minute}`;
}

/** 07-Dec-2026 09:12 IST */
export function formatDateTime(v: string | null | undefined): string {
  if (!v) return "—";
  const d = parse(v);
  if (Number.isNaN(d.getTime())) return v;
  const p = parts(d, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  return `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute} IST`;
}

/** Elapsed time since an instant, for SLA clocks and ageing: "58 min", "2 h 10 min", "3 d". */
export function formatAge(v: string | null | undefined, now: Date = new Date()): string {
  if (!v) return "—";
  const ms = now.getTime() - parse(v).getTime();
  if (Number.isNaN(ms)) return "—";
  const min = Math.max(0, Math.floor(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h${min % 60 ? ` ${min % 60} min` : ""}`;
  return `${Math.floor(h / 24)} d`;
}

export function ageDays(v: string | null | undefined, now: Date = new Date()): number | null {
  if (!v) return null;
  const ms = now.getTime() - parse(v).getTime();
  return Number.isNaN(ms) ? null : Math.floor(ms / 86_400_000);
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s % 60)} s`;
}

/** Today's IST calendar date as YYYY-MM-DD (for date input minimums). */
export function todayIst(): string {
  const p = parts(new Date(), { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${p.year}-${p.month}-${p.day}`;
}

export function isPastDate(v: string | null | undefined): boolean {
  return !!v && v < todayIst();
}

/** Remaining time for SLA clocks: "2 d 4 h", "3 h 10 min", "12 min". */
export function formatTimeLeft(ms: number): string {
  if (ms <= 0) return "0 min";
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}
