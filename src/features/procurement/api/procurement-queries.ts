// Procurement & Supplier endpoints (agent-backend app/api/procurement.py). Mutations wait for the server.
import { api, newIdempotencyKey, qs } from "@/api/client";
import { sendOutcomeText, type SendOutcome } from "@/features/platform/approvals/api/send-outcome";
import { queryKeys } from "@/api/query-keys";
import type {
  ProcurementSummary,
  Comparison,
  DelayRecord,
  ExpectedDeliveriesReport,
  List,
  Page,
  PriceVariationReport,
  ProcPendingReport,
  PurchaseOrder,
  PurchaseRequisition,
  Rfq,
  SendAuthorisationRecord,
  Shortage,
  Supplier,
  SupplierDetail,
  SupplierFollowup,
  SupplierLookup,
  SupplierPerformanceReport,
  SupplierQuotation,
} from "@/api/types";
import { useApiMutation, useApiQuery } from "@/hooks/use-api";

export const useShortages = () => useApiQuery<List<Shortage>>(queryKeys.procurement.shortages, "/api/v1/procurement/shortages", { refetchInterval: 30_000 });

export const useRequisitions = (p: { status?: string } = {}) =>
  useApiQuery<Page<PurchaseRequisition>>(queryKeys.procurement.requisitions(p), `/api/v1/procurement/requisitions${qs({ page_size: 100, ...p })}`, { refetchInterval: 30_000 });

const WF_ACTIVE = (s?: string) => s === "running";
export const useRequisition = (id: string | undefined) =>
  useApiQuery<PurchaseRequisition>(queryKeys.procurement.requisition(id ?? ""), id ? `/api/v1/procurement/requisitions/${id}` : null, {
    refetchInterval: (q) => (WF_ACTIVE(q.state.data?.workflow?.status) ? 5000 : false),
  });

export interface PrCreate { item_id: string; qty: string; need_by: string; reason: string; uom?: string }
/** API-30 manual PR: queued as PRC.HANDLE_PR (202 + task id). Idempotency-Key prevents duplicates on retry. */
export const useCreateRequisition = () =>
  useApiMutation<PrCreate, { task_id: string }>({
    mutationFn: (body) => api.post("/api/v1/procurement/requisitions", body, { idempotencyKey: newIdempotencyKey() }),
    invalidate: [queryKeys.procurement.all, queryKeys.platform.all],
    success: (r) => `Requisition request queued (${r.task_id}). It appears once validated.`,
  });

export const usePatchRequisition = (id: string) =>
  useApiMutation<{ body: { item_id?: string; qty?: string; uom?: string; need_by?: string }; rowVersion: number }, PurchaseRequisition>({
    mutationFn: ({ body, rowVersion }) => api.patch(`/api/v1/procurement/requisitions/${id}`, body, { ifMatch: rowVersion }),
    invalidate: [queryKeys.procurement.all],
    success: "Requisition updated",
  });

export const useSuppliers = () => useApiQuery<List<Supplier>>(queryKeys.procurement.suppliers({}), "/api/v1/procurement/suppliers");
export const useSupplierLookup = (itemId: string | null | undefined) =>
  useApiQuery<SupplierLookup>(queryKeys.procurement.suppliers({ item_id: itemId ?? "" }), itemId ? `/api/v1/procurement/suppliers?item_id=${encodeURIComponent(itemId)}` : null);
export const useSupplier = (id: string | undefined) => useApiQuery<SupplierDetail>(queryKeys.procurement.supplier(id ?? ""), id ? `/api/v1/procurement/suppliers/${id}` : null);

export const useRfqs = () => useApiQuery<List<Rfq>>(queryKeys.procurement.rfqs, "/api/v1/procurement/rfqs", { refetchInterval: 30_000 });
export const useRfq = (id: string | undefined) =>
  useApiQuery<Rfq>(queryKeys.procurement.rfq(id ?? ""), id ? `/api/v1/procurement/rfqs/${id}` : null, {
    refetchInterval: (q) => (q.state.data && ["open", "sent", "pending_approval", "approved"].includes(q.state.data.status) ? 10_000 : false),
  });

export const useAddRfqSupplier = (rfqId: string) =>
  useApiMutation<{ supplier_id: string; exception_reason?: string | null }, Rfq>({
    mutationFn: (body) => api.post(`/api/v1/procurement/rfqs/${rfqId}/suppliers`, body),
    invalidate: [queryKeys.procurement.rfq(rfqId), queryKeys.procurement.rfqs],
    success: (_r, v) => `${v.supplier_id} added to ${rfqId}`,
  });
export const useRemoveRfqSupplier = (rfqId: string) =>
  useApiMutation<string, Rfq>({
    mutationFn: (sid) => api.del(`/api/v1/procurement/rfqs/${rfqId}/suppliers/${sid}`),
    invalidate: [queryKeys.procurement.rfq(rfqId), queryKeys.procurement.rfqs],
    success: (_r, sid) => `${sid} removed from ${rfqId}`,
  });
/** API-36: the human confirms the supplier list; AP-RFQ-SEND is always required before anything is sent. */
export const useSubmitRfq = (rfqId: string) =>
  useApiMutation<void, { rfq_id: string; approval_id: string }>({
    mutationFn: () => api.post(`/api/v1/procurement/rfqs/${rfqId}/submit-send`),
    invalidate: [queryKeys.procurement.all, queryKeys.approvals.all],
    success: (r) => `Submitted for approval (${r.approval_id})`,
  });
export const useRetryRfqSend = (rfqId: string) =>
  useApiMutation<void, { resumed: boolean }>({ mutationFn: () => api.post(`/api/v1/procurement/rfqs/${rfqId}/retry-send`), invalidate: [queryKeys.procurement.all], success: (r) => (r.resumed ? "Send retry requested" : "Nothing was waiting to be retried") });
export const useCloseCollection = (rfqId: string) =>
  useApiMutation<void, { resumed: boolean }>({ mutationFn: () => api.post(`/api/v1/procurement/rfqs/${rfqId}/close-collection`), invalidate: [queryKeys.procurement.all], success: "Response window closed; comparing the quotes received" });

export const useSupplierQuotes = (p: { status?: string } = {}) =>
  useApiQuery<List<SupplierQuotation>>(queryKeys.procurement.supplierQuotes(p), `/api/v1/procurement/supplier-quotations${qs(p)}`, { refetchInterval: 30_000 });
export const useSupplierQuote = (id: string | null | undefined) =>
  useApiQuery<SupplierQuotation>(queryKeys.procurement.supplierQuote(id ?? ""), id ? `/api/v1/procurement/supplier-quotations/${id}` : null);

export interface SqPatchBody {
  unit_price?: string; qty?: string; freight?: string; other_charges?: string; tax_amount?: string; total?: string;
  lead_time_days?: number; payment_terms?: string; valid_until?: string; spec_match?: string; spec_deviation?: string; note: string;
  uom?: string;
  /** SQ-0 (SQ0/2): review-reason fingerprints resolved by `evidence` (the supplier's corrected or clarifying document). */
  resolve?: string[];
  evidence?: { filename: string; content_type: string; content_b64: string };
}
/** Human review of a parse failure / conflict: values are attributed to the reviewer and re-checked (footing, landed cost). */
export const useReviewSupplierQuote = (id: string) =>
  useApiMutation<{ body: SqPatchBody; rowVersion: number }, SupplierQuotation>({
    mutationFn: ({ body, rowVersion }) => api.patch(`/api/v1/procurement/supplier-quotations/${id}`, body, { ifMatch: rowVersion }),
    invalidate: [queryKeys.procurement.all],
    success: (r) => `Review saved. Status: ${r.status.replace(/_/g, " ")}`,
  });

export const useComparison = (id: string | null | undefined) =>
  useApiQuery<Comparison>(queryKeys.procurement.comparison(id ?? ""), id ? `/api/v1/procurement/comparisons/${id}` : null);
export const useRecompute = (id: string) =>
  useApiMutation<void, Comparison>({ mutationFn: () => api.post(`/api/v1/procurement/comparisons/${id}/recompute`), invalidate: [queryKeys.procurement.all], success: "Comparison recomputed by the server" });
/** API-40: human selection raises AP-SUP-SELECT. 409 DEMAND_PROVISIONAL / QUOTE_NOT_ACCEPTED, 422 EXCEPTION_REASON_REQUIRED. */
export const useSelectSupplier = (id: string) =>
  useApiMutation<{ supplier_quotation_id: string; reason: string; exception_reason?: string | null }, { comparison_id: string; approval_id: string; band: string }>({
    mutationFn: (body) => api.post(`/api/v1/procurement/comparisons/${id}/selection`, body),
    invalidate: [queryKeys.procurement.all, queryKeys.approvals.all],
    toastError: false,
    success: (r) => `Selection submitted for approval (${r.approval_id}, band ${r.band})`,
  });

export const usePurchaseOrders = () => useApiQuery<List<PurchaseOrder>>(queryKeys.procurement.purchaseOrders, "/api/v1/procurement/purchase-orders", { refetchInterval: 30_000 });
export const usePurchaseOrder = (id: string | null | undefined) =>
  useApiQuery<PurchaseOrder>(queryKeys.procurement.purchaseOrder(id ?? ""), id ? `/api/v1/procurement/purchase-orders/${id}` : null);
export const useRetryPoSend = (id: string) =>
  useApiMutation<void, { resumed: boolean }>({ mutationFn: () => api.post(`/api/v1/procurement/purchase-orders/${id}/retry-send`), invalidate: [queryKeys.procurement.all], success: (r) => (r.resumed ? "Send retry requested" : "Nothing was waiting to be retried") });
export const useRecordConfirmation = (id: string) =>
  useApiMutation<{ eta: string; note: string }, PurchaseOrder>({ mutationFn: (body) => api.post(`/api/v1/procurement/purchase-orders/${id}/confirmation`, body), invalidate: [queryKeys.procurement.all], success: "Supplier confirmation recorded" });
export const useRecordGrn = (id: string) =>
  useApiMutation<{ qty: string; note?: string }, { po_id: string; status: string }>({ mutationFn: (body) => api.post(`/api/v1/procurement/purchase-orders/${id}/grn`, body), invalidate: [queryKeys.procurement.all], success: "Goods receipt (simulated) published" });

export const useDelays = () => useApiQuery<List<DelayRecord>>(queryKeys.procurement.delays, "/api/v1/procurement/delays", { refetchInterval: 30_000 });
export const useDelay = (id: string | undefined) => useApiQuery<DelayRecord>(queryKeys.procurement.delay(id ?? ""), id ? `/api/v1/procurement/delays/${id}` : null);

type ProcReport = { pending: ProcPendingReport; supplier_performance: SupplierPerformanceReport; price_variation: PriceVariationReport; expected_deliveries: ExpectedDeliveriesReport };
/** D-PRC tile figures aggregated by the server (SQL counts and totals). */
export const useProcurementSummary = () => useApiQuery<ProcurementSummary>(queryKeys.procurement.summary, "/api/v1/procurement/summary");
export const useProcurementReport = <K extends keyof ProcReport>(kind: K, enabled = true) =>
  useApiQuery<ProcReport[K]>(queryKeys.procurement.report(kind), enabled ? `/api/v1/procurement/reports/${kind}` : null);

// S-3 supplier reminders and delay follow-ups: drafted by AG-04, sent only after AP-SUP-FUP-SEND of the exact message.
export const useSupplierFollowups = (p: { rfq_id?: string; po_id?: string; delay_id?: string; status?: string } = {}) =>
  useApiQuery<List<SupplierFollowup>>(queryKeys.procurement.supplierFollowups(p), `/api/v1/procurement/supplier-followups${qs(p)}`, { refetchInterval: 30_000 });
export const useSupplierFollowup = (id: string | null | undefined) =>
  useApiQuery<SupplierFollowup>(queryKeys.procurement.supplierFollowup(id ?? ""), id ? `/api/v1/procurement/supplier-followups/${id}` : null);
export const useSupplierFollowupAuthorisation = (id: string | null | undefined) =>
  useApiQuery<SendAuthorisationRecord>(queryKeys.procurement.supplierFollowupAuth(id ?? ""), id ? `/api/v1/procurement/supplier-followups/${id}/authorisation` : null);
export const useSaveSupplierFollowupDraft = () =>
  useApiMutation<{ id: string; rowVersion: number; subject: string; body: string }, SupplierFollowup>({
    mutationFn: ({ id, rowVersion, subject, body }) => api.put(`/api/v1/procurement/supplier-followups/${id}/draft`, { subject, body }, { ifMatch: rowVersion }),
    invalidate: [queryKeys.procurement.all, queryKeys.approvals.all],
    success: (r) => `Draft saved (version ${r.content_version})`,
  });
export const useRequestSupplierFollowupApproval = () =>
  useApiMutation<{ id: string }, { supplier_followup_id: string; approval_id: string; content_version: number; artifact_hash: string }>({
    mutationFn: ({ id }) => api.post(`/api/v1/procurement/supplier-followups/${id}/request-approval`),
    invalidate: [queryKeys.procurement.all, queryKeys.approvals.all, queryKeys.platform.all],
    success: (r) => `Approval ${r.approval_id} requested`,
  });
export const useSendSupplierFollowup = () =>
  useApiMutation<{ id: string; artifactHash: string }, SendOutcome & { supplier_followup_id: string }>({
    mutationFn: ({ id, artifactHash }) => api.post(`/api/v1/procurement/supplier-followups/${id}/send`, { artifact_hash: artifactHash }),
    invalidateOnError: true, // a failed send is recorded server-side (status failed, execution, notification)
    invalidate: [queryKeys.procurement.all, queryKeys.platform.all, queryKeys.approvals.all],
    success: (r) => sendOutcomeText(r, "Supplier follow-up"),
  });
