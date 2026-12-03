// One shared Server-Sent Events connection to API-67 (/api/v1/stream) per signed-in session.
// The backend streams `notification` events (RBAC-filtered per user/role) and a `heartbeat` every few seconds.
// Controlled reconnect with exponential backoff (1 s .. 30 s + jitter), duplicate suppression by notification id,
// and a subscribable connection state for the topbar indicator. Components never open their own EventSource.
import type { Notification } from "./types";

export type SseState = "idle" | "connecting" | "open" | "reconnecting" | "failed";
type NotificationHandler = (n: Notification) => void;

const MAX_BACKOFF_MS = 30_000;
const FAIL_AFTER_ATTEMPTS = 6; // after this many consecutive failures the state shows "failed" (still retrying)

class SseClient {
  private es: EventSource | null = null;
  private state: SseState = "idle";
  private attempts = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seen = new Set<number>();
  private handlers = new Set<NotificationHandler>();
  private stateListeners = new Set<() => void>();
  private lastEventAt: number | null = null;
  private url = "/api/v1/stream";

  start(url = this.url) {
    this.url = url;
    if (this.es || this.timer) return;
    this.connect();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.es?.close();
    this.es = null;
    this.attempts = 0;
    this.seen.clear();
    this.setState("idle");
  }

  onNotification(fn: NotificationHandler) {
    this.handlers.add(fn);
    return () => {
      this.handlers.delete(fn);
    };
  }

  subscribe = (fn: () => void) => {
    this.stateListeners.add(fn);
    return () => {
      this.stateListeners.delete(fn);
    };
  };

  getState = () => this.state;
  getLastEventAt = () => this.lastEventAt;

  private setState(s: SseState) {
    if (s === this.state) return;
    this.state = s;
    this.stateListeners.forEach((l) => l());
  }

  private connect() {
    if (typeof EventSource === "undefined") {
      this.setState("failed");
      return;
    }
    this.timer = null;
    this.setState(this.attempts ? "reconnecting" : "connecting");
    const es = new EventSource(this.url, { withCredentials: false });
    this.es = es;
    es.onopen = () => {
      this.attempts = 0;
      this.setState("open");
    };
    es.addEventListener("heartbeat", () => {
      this.lastEventAt = Date.now();
      if (this.state !== "open") this.setState("open");
    });
    es.addEventListener("notification", (ev) => {
      this.lastEventAt = Date.now();
      let n: Notification;
      try {
        n = JSON.parse((ev as MessageEvent).data) as Notification;
      } catch {
        return;
      }
      if (typeof n.id === "number") {
        if (this.seen.has(n.id)) return; // duplicate delivery after reconnect
        this.seen.add(n.id);
        if (this.seen.size > 2000) this.seen = new Set([...this.seen].slice(-1000));
      }
      this.handlers.forEach((h) => h(n));
    });
    es.onerror = () => {
      // Take over reconnection from the browser so backoff is controlled and bounded.
      es.close();
      if (this.es !== es) return;
      this.es = null;
      this.attempts += 1;
      this.setState(this.attempts >= FAIL_AFTER_ATTEMPTS ? "failed" : "reconnecting");
      const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** (this.attempts - 1)) + Math.random() * 500;
      this.timer = setTimeout(() => this.connect(), delay);
    };
  }
}

export const sseClient = new SseClient();

/** Maps a notification to the query domains whose data it may have changed. */
export function domainsForNotification(n: Pick<Notification, "kind" | "link">): string[][] {
  const out: string[][] = [["platform", "notifications"]];
  const link = n.link || "";
  const kind = n.kind || "";
  if (link.includes("/approvals") || kind.includes("approval")) out.push(["approvals"]);
  if (link.includes("/sales") || /enquir|quotation|followup|customer|order/.test(kind)) out.push(["sales"]);
  if (link.includes("/procurement") || /rfq|supplier|po_|purchase|delay|shortage|requisition|supply/.test(kind)) out.push(["procurement"]);
  if (/task|agent|failed|workflow|dead_letter/.test(kind)) out.push(["platform", "agents"], ["platform", "tasks"]);
  if (/mail|email|message/.test(kind)) out.push(["platform", "mail"], ["sales", "enquiries"]);
  return out;
}
