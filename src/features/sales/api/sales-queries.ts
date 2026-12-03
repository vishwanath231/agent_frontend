// AG-02 Sales & CRM endpoints (agent-backend app/api/sales.py). All mutations wait for server confirmation.
import { api, newIdempotencyKey, qs } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type {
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
/** API-22: OQ-16 - the salesperson's explicit send is the human approval for a follow-up; executed by the backend. */
export const useSendFollowup = () =>
  useApiMutation<{ id: string; subject: string; body: string }, { followup_id: string; execution_id: string; duplicate: boolean }>({
    mutationFn: ({ id, subject, body }) => api.post(`/api/v1/sales/followups/${id}/send`, { subject, body }),
    invalidate: [queryKeys.sales.followups, queryKeys.platform.all],
    success: (r) => (r.duplicate ? "Already sent earlier (no duplicate)" : "Follow-up sent through the execution service"),
  });

type SalesReport = { pipeline: PipelineReport; pending_quotes: PendingQuotesReport; lost_analysis: LostReport; repeat_customers: RepeatCustomersReport; activity: ActivityReport };
export const useSalesReport = <K extends keyof SalesReport>(kind: K, enabled = true) =>
  useApiQuery<SalesReport[K]>(queryKeys.sales.report(kind), enabled ? `/api/v1/sales/reports/${kind}` : null);
