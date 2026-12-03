// Centralised mapping of RFC 7807 problem+json errors to user-facing messages (Ch 17.1).

export interface ProblemBody {
  title?: string;
  detail?: string;
  code?: string;
  status?: number;
  trace_id?: string;
  errors?: { loc?: (string | number)[]; msg?: string; field?: string; message?: string }[];
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: ProblemBody;
  readonly retryAfter: string | null;
  readonly traceId: string | null;
  constructor(status: number, body: unknown, retryAfter: string | null = null, traceId: string | null = null) {
    const b = (body && typeof body === "object" ? body : {}) as ProblemBody;
    super(b.detail || b.title || `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = b.code || "ERROR";
    this.body = b;
    this.retryAfter = retryAfter;
    this.traceId = b.trace_id || traceId;
  }
  get fieldErrors(): { field: string; message: string }[] {
    return (this.body.errors || []).map((e) => ({
      field: e.field || (e.loc || []).slice(1).join("."),
      message: e.message || e.msg || "invalid",
    }));
  }
}

export class NetworkError extends Error {
  constructor() {
    super("The server could not be reached. Check your connection and try again.");
    this.name = "NetworkError";
  }
}

export interface DescribedError {
  title: string;
  message: string;
  code?: string;
  traceId?: string | null;
  status?: number;
  retryable: boolean;
}

export function describeError(e: unknown): DescribedError {
  if (e instanceof NetworkError) return { title: "Connection problem", message: e.message, code: "NETWORK", retryable: true };
  if (e instanceof ApiError) {
    const base = { code: e.code, traceId: e.traceId, status: e.status };
    switch (true) {
      case e.status === 401:
        return { ...base, title: "Session expired", message: "Please sign in again.", retryable: false };
      case e.status === 403:
        return { ...base, title: "Not permitted", message: e.message || "Your role does not allow this action.", retryable: false };
      case e.status === 404:
        return { ...base, title: "Not found", message: e.message || "The record does not exist or is not visible to you.", retryable: false };
      case e.status === 409:
        return { ...base, title: "Action not possible now", message: e.message, retryable: false };
      case e.status === 412:
        return {
          ...base,
          title: "Changed by someone else",
          message: `This record was updated after you opened it (${e.message}). Reload it and apply your change again.`,
          retryable: false,
        };
      case e.status === 422: {
        const fields = e.fieldErrors.map((f) => `${f.field ? `${f.field}: ` : ""}${f.message}`).join("; ");
        return { ...base, title: "Check the entered values", message: fields || e.message, retryable: false };
      }
      case e.status === 423:
        return { ...base, title: "Account locked", message: e.message, retryable: false };
      case e.status === 428:
        return { ...base, title: "Version required", message: e.message, retryable: false };
      case e.status === 429:
        return {
          ...base,
          title: "Too many requests",
          message: `Please wait${e.retryAfter ? ` ${e.retryAfter} s` : " a moment"} and try again.`,
          retryable: true,
        };
      case e.status >= 500:
        return { ...base, title: "Server error", message: e.message || "Something went wrong on the server.", retryable: true };
      default:
        return { ...base, title: "Request failed", message: e.message, retryable: true };
    }
  }
  if ((e as Error)?.name === "AbortError") return { title: "Cancelled", message: "The request was cancelled.", retryable: true };
  return { title: "Unexpected error", message: String((e as Error)?.message || e), retryable: true };
}

export const errorMessage = (e: unknown) => {
  const d = describeError(e);
  return `${d.message}${d.code && d.code !== "ERROR" ? ` (${d.code})` : ""}`;
};
