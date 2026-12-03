// Thin API client: cookie session + CSRF header, problem+json errors, If-Match / Idempotency-Key helpers.

export class ApiError extends Error {
  status: number;
  code: string;
  body: any;
  constructor(status: number, body: any) {
    super(body?.detail || body?.title || `HTTP ${status}`);
    this.status = status;
    this.code = body?.code || "ERROR";
    this.body = body;
  }
}

let csrf = "";
export const setCsrf = (t: string) => {
  csrf = t;
};

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

type Opts = { ifMatch?: number | string; idempotencyKey?: string; signal?: AbortSignal };

async function request<T>(method: string, url: string, body?: unknown, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRF-Token"] = csrf;
  if (opts.ifMatch !== undefined) headers["If-Match"] = String(opts.ifMatch);
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;
  const r = await fetch(url, {
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: opts.signal,
  });
  const text = await r.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text.slice(0, 300) };
  }
  if (!r.ok) {
    if (r.status === 401 && !url.endsWith("/auth/login")) onUnauthorized();
    throw new ApiError(r.status, data);
  }
  return data as T;
}

export const api = {
  get: <T = any>(url: string, opts?: Opts) => request<T>("GET", url, undefined, opts),
  post: <T = any>(url: string, body?: unknown, opts?: Opts) => request<T>("POST", url, body ?? {}, opts),
  patch: <T = any>(url: string, body: unknown, opts?: Opts) => request<T>("PATCH", url, body, opts),
  put: <T = any>(url: string, body: unknown, opts?: Opts) => request<T>("PUT", url, body, opts),
  del: <T = any>(url: string, opts?: Opts) => request<T>("DELETE", url, undefined, opts),
};

export const newKey = () =>
  (crypto as any).randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    const extra = e.body?.errors ? ": " + e.body.errors.map((x: any) => `${(x.loc || []).slice(1).join(".")} ${x.msg}`).join("; ") : "";
    return `${e.message}${extra} (${e.code})`;
  }
  return String((e as any)?.message || e);
}

export async function fileToB64(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
