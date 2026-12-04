// Result of a send through the execution service: sent, a suppressed duplicate, or deferred by the send window
// (P-01 §11; HTTP 202 with the time the scheduled resend runs).
import { formatDateTime } from "@/utils/date";

export interface SendOutcome {
  execution_id?: string;
  duplicate?: boolean;
  status?: string;
  approval_id?: string | null;
  deferred?: boolean;
  not_before?: string;
  resend_task_id?: string;
}

export function sendOutcomeText(r: SendOutcome, what: string): string {
  if (r.deferred) return `${what} deferred: outside the send window. It will be sent at ${formatDateTime(r.not_before)} unless an approver releases it sooner.`;
  return r.duplicate ? "Already sent earlier (no duplicate)" : `${what} sent through the execution service`;
}
