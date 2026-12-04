// Sales & CRM endpoints (agent-backend app/api/sales.py). All mutations wait for server confirmation.
import { api, newIdempotencyKey, qs } from "@/api/client";
import { sendOutcomeText, type SendOutcome } from "@/features/platform/approvals/api/send-outcome";
import { queryKeys } from "@/api/query-keys";
import type {
  SalesSummary,
  FollowupDetail,
  SendAuthorisationRecord,
  ActivityReport,
  Customer,
  CustomerDetail,
  Enquiry,
  EnquiryDetail,
  Followup,
  List,
  LostReport,
  Opportunity,
  Page,
  PendingQuotesReport,
  PipelineReport,
  Quotation,
  RepeatCustomersReport,
} from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

const AGENT_ACTIVE = new Set(["received", "extracting", "extracted", "matching", "peer_wait", "quote_draft_pending", "drafting"]);

export const useEnquiries = (p: { status?: string; q?: string; page_no?: number; page_size?: number } = {}) =>
  useApiQuery<Page<Enquiry>>(queryKeys.sales.enquiries(p), `/api/v1/sales/enquiries${qs({ page_size: 100, ...p })}`, { refetchInterval: 30_000 });

export const useEnquiry = (id: string | undefined) =>
  useApiQuery<EnquiryDetail>(queryKeys.sales.enquiry(id ?? ""), id ? `/api/v1/sales/enquiries/${id}` : null, {
    // While the agent is still working (workflow running) refresh in the background; SSE also invalidates.
    refetchInterval: (q) => {
      const d = q.state.data;
      if (!d) return false;
      return AGENT_ACTIVE.has(d.status) || d.workflow?.status === "running" ? 5000 : false;
    },
  });

export interface EnquiryPatchBody {
  customer_id?: string;
  need_by?: string;
  quote_by?: string;
  contact_email?: string;
  lines?: { line_no: number; item_id?: string; qty?: string; uom?: string }[];
  status?: "closed_not_enquiry";
}
export const usePatchEnquiry = (id: string) =>
  useApiMutation<{ body: EnquiryPatchBody; rowVersion: number }, EnquiryDetail>({
    mutationFn: ({ body, rowVersion }) => api.patch(`/api/v1/sales/enquiries/${id}`, body, { ifMatch: rowVersion }),
    invalidate: [queryKeys.sales.all],
    success: (_r, v) => (v.body.status === "closed_not_enquiry" ? "Closed as not an enquiry" : "Enquiry updated"),
  });

export const useQuotePack = (id: string) =>
  useApiMutation<void, { workflow_id: string; resumed: boolean }>({
    mutationFn: () => api.post(`/api/v1/sales/enquiries/${id}/quote-pack`, undefined, { idempotencyKey: newIdempotencyKey() }),
    invalidate: [queryKeys.sales.all, queryKeys.platform.all],
    success: (r) => (r.resumed ? `Quote pack resumed on ${r.workflow_id}` : `Quote pack started (${r.workflow_id})`),
  });

export const useReextract = (id: string) =>
  useApiMutation<void, { task_id: string }>({
    mutationFn: () => api.post(`/api/v1/sales/enquiries/${id}/reextract`),
    invalidate: [queryKeys.sales.enquiry(id)],
    success: (r) => `Re-extraction queued (${r.task_id})`,
  });

export const useQuotations = (p: { status?: string } = {}) =>
  useApiQuery<Page<Quotation>>(queryKeys.sales.quotations(p), `/api/v1/sales/quotations${qs({ page_size: 100, ...p })}`, { refetchInterval: 30_000 });

export const useQuotation = (id: string | undefined) =>
  useApiQuery<Quotation>(queryKeys.sales.quotation(id ?? ""), id ? `/api/v1/sales/quotations/${id}` : null, {
    refetchInterval: (q) => (q.state.data && ["drafting", "approved", "sending"].includes(q.state.data.status) ? 5000 : false),
  });

export interface QuotationPatchBody {
  payment_terms?: string;
  delivery_terms?: string;
  notes?: string;
  exclusions?: string;
  validity_days?: number;
  lines?: { line_no: number; unit_price?: string; qty?: string; promised_date?: string }[];
}
/** A revision creates a new version server-side and supersedes any pending approval (hash-bound). */
export const usePatchQuotation = (id: string) =>
  useApiMutation<{ body: QuotationPatchBody; rowVersion: number }, Quotation>({
    mutationFn: ({ body, rowVersion }) => api.patch(`/api/v1/sales/quotations/${id}`, body, { ifMatch: rowVersion }),
    invalidate: [queryKeys.sales.all, queryKeys.approvals.all],
    success: (r) => `Saved as version ${r.version}. Any pending approval was superseded.`,
  });

export const useSubmitQuotation = (id: string) =>
  useApiMutation<void, Quotation>({
    mutationFn: () => api.post(`/api/v1/sales/quotations/${id}/submit`),
    invalidate: [queryKeys.sales.all, queryKeys.approvals.all],
    success: "Submitted for checks and approval",
  });

export const useRetryQuotationSend = (id: string) =>
  useApiMutation<void, { resumed: boolean }>({
    mutationFn: () => api.post(`/api/v1/sales/quotations/${id}/retry-send`),
    invalidate: [queryKeys.sales.all],
    success: (r) => (r.resumed ? "Send retry requested" : "Nothing was waiting to be retried"),
  });

export const useCustomers = (q?: string) =>
  useApiQuery<List<Customer>>(queryKeys.sales.customers({ q }), `/api/v1/sales/customers${qs({ q })}`);
export const useCustomer = (id: string | undefined) =>
  useApiQuery<CustomerDetail>(queryKeys.sales.customer(id ?? ""), id ? `/api/v1/sales/customers/${id}` : null);

export const useCreditOverride = (id: string) =>
  useApiMutation<{ until: string; reason: string }, Customer>({
    mutationFn: (body) => api.post(`/api/v1/sales/customers/${id}/credit-override`, body),
    invalidate: [queryKeys.sales.all],
    success: "Credit hold override recorded",
  });

export const useOpportunities = () => useApiQuery<List<Opportunity>>(queryKeys.sales.opportunities, "/api/v1/sales/opportunities", { refetchInterval: 30_000 });

export interface StageBody {
  stage: string;
  lost_reason?: string;
  lost_detail?: string;
  competitor?: string;
  customer_po_ref?: string;
}
export const useSetStage = () =>
  useApiMutation<{ id: string; rowVersion: number; body: StageBody }, Opportunity>({
    mutationFn: ({ id, rowVersion, body }) => api.post(`/api/v1/sales/opportunities/${id}/stage`, body, { ifMatch: rowVersion }),
    invalidate: [queryKeys.sales.all, queryKeys.procurement.all],
    success: (r) => `${r.id} moved to ${r.stage}`,
  });

export const useFollowups = () => useApiQuery<List<Followup>>(queryKeys.sales.followups, "/api/v1/sales/followups");
export const useFollowup = (id: string | undefined) =>
  useApiQuery<FollowupDetail>(queryKeys.sales.followup(id ?? ""), id ? `/api/v1/sales/followups/${id}` : null);
/** S-2: save the edited message. A change is a new content version; any approval of the old text no longer applies. */
export const useSaveFollowupDraft = () =>
  useApiMutation<{ id: string; rowVersion: number; subject: string; body: string }, FollowupDetail>({
    mutationFn: ({ id, rowVersion, subject, body }) => api.put(`/api/v1/sales/followups/${id}/draft`, { subject, body }, { ifMatch: rowVersion }),
    invalidate: [queryKeys.sales.followups],
    success: (r) => `Draft saved (version ${r.content_version})`,
  });
/** S-2: open AP-FUP-SEND for the exact saved message (snapshot + hash). Decided on the approval screen. */
export const useRequestFollowupApproval = () =>
  useApiMutation<{ id: string }, { followup_id: string; approval_id: string; content_version: number; artifact_hash: string }>({
    mutationFn: ({ id }) => api.post(`/api/v1/sales/followups/${id}/request-approval`),
    invalidate: [queryKeys.sales.followups, queryKeys.platform.all, queryKeys.approvals.all],
    success: (r) => `Approval ${r.approval_id} requested`,
  });
/** API-22: send the APPROVED follow-up. Only the stored, approved message can be sent; the hash proves what the user saw. */
export const useSendFollowup = () =>
  useApiMutation<{ id: string; artifactHash: string }, SendOutcome & { followup_id: string }>({
    mutationFn: ({ id, artifactHash }) => api.post(`/api/v1/sales/followups/${id}/send`, { artifact_hash: artifactHash }),
    invalidateOnError: true, // a failed send is recorded server-side (status failed, execution, notification)
    invalidate: [queryKeys.sales.followups, queryKeys.platform.all, queryKeys.approvals.all],
    success: (r) => sendOutcomeText(r, "Follow-up"),
  });
/** P-04 §8: who authorised the message, under which role, the exact approved text, executions and history (read-only). */
export const useFollowupAuthorisation = (id: string | undefined) =>
  useApiQuery<SendAuthorisationRecord>(queryKeys.sales.followupAuth(id ?? ""), id ? `/api/v1/sales/followups/${id}/authorisation` : null);

type SalesReport = { pipeline: PipelineReport; pending_quotes: PendingQuotesReport; lost_analysis: LostReport; repeat_customers: RepeatCustomersReport; activity: ActivityReport };
/** D-SAL tile figures aggregated by the server (SQL counts, scoped like the lists). */
export const useSalesSummary = () => useApiQuery<SalesSummary>(queryKeys.sales.summary, "/api/v1/sales/summary");
export const useSalesReport = <K extends keyof SalesReport>(kind: K, enabled = true) =>
  useApiQuery<SalesReport[K]>(queryKeys.sales.report(kind), enabled ? `/api/v1/sales/reports/${kind}` : null);
