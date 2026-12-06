// Response types for /api/v1. The backend serialises SQLAlchemy rows directly (app/api/deps.py `row`): decimals and
// dates arrive as strings. Request bodies come from the generated OpenAPI schema (./generated/schema.d.ts); response
// bodies are untyped in OpenAPI, so they are declared here from app/models/* and the API view functions.
import type { components } from "./generated/schema";

export type Schemas = components["schemas"];
export type Decimal = string;
export type IsoDate = string; // YYYY-MM-DD (IST business date)
export type IsoDateTime = string; // ISO-8601 UTC
export type DataMode = "live" | "simulated";

export interface Audited {
  created_at: IsoDateTime;
  created_by: string | null;
  updated_at: IsoDateTime;
  updated_by: string | null;
  row_version: number;
}
export interface Projection {
  external_ref?: string | null;
  source_system?: string;
  as_of?: IsoDateTime;
  data_mode?: DataMode;
}
export interface List<T> {
  items: T[];
  total?: number;
}
export interface Page<T> extends List<T> {
  total: number;
  page: number;
  page_size: number;
}

// ------------------------------------------------------------------ auth
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  delegate_to: string | null;
  delegate_until: string | null;
}
export interface SessionResponse {
  user: SessionUser;
  csrf_token: string | null;
}
/** GET /api/v1/auth/demo: the account the server signs in without a password (DEMO_LOGIN_EMAIL, non-live profiles only). */
export type DemoAccount = { enabled: true; email: string; name: string } | { enabled: false };
export interface SystemInfo {
  env: string;
  mail_mode: "smtp" | "outlook" | "simulator";
  llm_provider: string;
  erp_mode: string;
  emergency_stop: boolean;
  data_notice: string | null;
}
export interface UserRef {
  id: string;
  name: string;
  roles: string[];
}

// ------------------------------------------------------------------ master data
export interface Item extends Audited, Projection {
  id: string;
  description: string;
  item_type: string;
  uom: string;
  make_or_buy: string;
  spec: string | null;
  drawing_ref: string | null;
  aliases: string[];
  hsn: string | null;
  gst_pct: Decimal;
  active: boolean;
}

// ------------------------------------------------------------------ sales
export interface Conflict {
  field?: string;
  values?: unknown[];
  note?: string;
  [k: string]: unknown;
}
export interface SourceRef {
  ref?: string;
  kind?: string;
  locator?: string;
  [k: string]: unknown;
}
/** P-02 envelope stored per enquiry line for each peer result. */
export interface PeerEnvelope<D = Record<string, unknown>> {
  status: string;
  summary?: string;
  task_id?: string;
  data_mode?: DataMode;
  missing_fields?: string[];
  data?: D;
}
export interface AvailabilityData {
  uom?: string;
  as_of?: IsoDateTime;
  plant?: string;
  formula?: string;
  item_id?: string;
  need_by?: IsoDate;
  on_hand?: Decimal;
  reserved?: Decimal;
  blocked?: Decimal;
  rejected?: Decimal;
  available?: Decimal;
  required?: Decimal;
  shortage_qty?: Decimal;
  incoming_within_need_by?: Decimal;
}
export interface SupplyMaterial {
  uom?: string;
  item_id?: string;
  need_by?: IsoDate;
  shortage_qty?: Decimal;
  shortage_id?: string;
  calculation?: Record<string, unknown>;
  supply_options?: Record<string, unknown>;
  [k: string]: unknown;
}
export interface EnquiryLine extends Audited {
  id: number;
  enquiry_id: string;
  line_no: number;
  item_id: string | null;
  product_text: string;
  specifications: string | null;
  drawing_refs: string[];
  qty: Decimal | null;
  uom: string | null;
  target_price: Decimal | null;
  match_confidence: Decimal | null;
  availability: PeerEnvelope<AvailabilityData> | Record<string, never>;
  leadtime: PeerEnvelope<{ earliest_finish?: IsoDate; formula?: string; constraints?: { type: string; detail: string }[] }> | Record<string, never>;
  pricing: PeerEnvelope<{ suggested_price?: Decimal; margin_pct?: Decimal; cost_total?: Decimal; cost_sheet_id?: string }> | Record<string, never>;
  supply: (PeerEnvelope & { materials?: SupplyMaterial[] }) | Record<string, never>;
}
export interface MailMessage extends Audited {
  id: string;
  provider_message_id: string;
  mailbox: "sales" | "purchase";
  direction: "in" | "out";
  thread_id: string | null;
  in_reply_to: string | null;
  from_addr: string;
  to_addrs: string[];
  cc_addrs: string[];
  subject: string;
  body_text?: string;
  snippet?: string;
  attachment_ids: string[];
  received_at: IsoDateTime;
  classification: string | null;
  classification_confidence: Decimal | null;
  party_type: string | null;
  party_id: string | null;
  linked_entity_type: string | null;
  linked_entity_id: string | null;
  source: string;
  processed: boolean;
  attachments?: Artifact[];
}
export interface Artifact extends Audited {
  id: string;
  kind: string;
  filename: string;
  content_type: string;
  size: number;
  entity_type: string | null;
  entity_id: string | null;
  party_id: string | null;
  classification: string;
}
export interface Thread extends Audited {
  id: string;
  mailbox: string;
  subject: string;
  party_type: string | null;
  party_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  messages: MailMessage[];
}
/**
 * Server-computed SLA clock (agent-backend app/platform/sla.py; WF-01 §2.4 segments, P-05 §6 SLA clock). The UI only
 * displays it: state, deadline and ageing come from the API. basis "elapsed" = no working-hours calendar is configured.
 */
export interface SlaClock {
  segment: "enquiry_structured" | "quote_pack" | "approval" | "send_after_approval" | string;
  state: "open" | "overdue" | "paused" | "met" | "missed" | "stopped";
  due_at: IsoDateTime | null;
  breached_at: IsoDateTime | null;
  basis: "elapsed" | "business";
  age_s: number | null;
  overdue_s: number;
  remaining_s?: number;
  pause_reason?: string | null;
}
export interface Workflow extends Audited {
  id: string;
  definition: string;
  status: string;
  current_step: string | null;
  state?: Record<string, unknown>;
  steps: { at: IsoDateTime; step: string; outcome?: string; detail?: unknown }[];
  trace_id: string;
  parent_workflow_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  wait_kind: string | null;
  wait_key: string | null;
  wake_at: IsoDateTime | null;
  sla_due_at?: IsoDateTime | null;
  sla_breached_at?: IsoDateTime | null;
  sla?: SlaClock | null;
  tasks?: Task[];
}
export interface Customer extends Audited, Projection {
  id: string;
  name: string;
  gstin: string | null;
  domain: string | null;
  phone: string | null;
  city: string | null;
  owner_user_id: string | null;
  credit_hold: boolean;
  credit_override_until: IsoDate | null;
  /** Present only for sales_head, finance and management (server-side filter). */
  outstanding_ar?: Decimal;
  payment_terms: string;
  segment: string | null;
}
export interface CustomerContact extends Audited {
  id: number;
  customer_id: string;
  name: string;
  email: string;
  phone: string | null;
  is_primary: boolean;
}
export interface Opportunity extends Audited {
  id: string;
  enquiry_id: string;
  customer_id: string | null;
  customer_name?: string | null;
  stage: OpportunityStage;
  value: Decimal | null;
  currency: string;
  owner_user_id: string | null;
  lost_reason: string | null;
  lost_detail: string | null;
  competitor: string | null;
  customer_po_ref: string | null;
  sales_order_ref: string | null;
  stage_history: { at: IsoDateTime; by: string; from: string; to: string; reason?: string }[];
}
export type OpportunityStage = "new" | "qualified" | "quoted" | "negotiation" | "won" | "lost";
export interface CustomerDetail extends Customer {
  contacts: CustomerContact[];
  quotations: { id: string; version: number; status: string; grand_total: Decimal; created_at: IsoDateTime }[];
  enquiries: { id: string; status: string; created_at: IsoDateTime }[];
  orders: Opportunity[];
}
export interface Enquiry extends Audited {
  id: string;
  status: string;
  customer_id: string | null;
  customer_text: string | null;
  contact_name: string | null;
  contact_email: string | null;
  owner_user_id: string | null;
  source_message_id: string | null;
  thread_id: string | null;
  delivery_place: string | null;
  incoterms: string | null;
  need_by: IsoDate | null;
  quote_by: IsoDate | null;
  repeat_flag: boolean;
  missing_fields: string[];
  conflicts: Conflict[];
  confidence: Decimal | null;
  sources: SourceRef[];
  match_method: string | null;
  workflow_id: string | null;
  trace_id: string | null;
  /** list view only */
  customer_name?: string | null;
  products?: string;
  /** current SLA clock: quote pack once structured, else the extraction deadline */
  sla?: SlaClock | null;
}
export interface EnquiryDetail extends Enquiry {
  extraction: {
    confidence?: number;
    suspected_instructions?: string[];
    gstin?: string | null;
    model?: string;
    provider?: string;
    [k: string]: unknown;
  };
  lines: EnquiryLine[];
  source_message: MailMessage | null;
  customer: CustomerDetail | null;
  quotation: { id: string; version: number; status: string; grand_total: Decimal } | null;
  workflow: Workflow | null;
  opportunity: Opportunity | null;
}
export interface QuotationLine extends Audited {
  id: number;
  quotation_id: string;
  line_no: number;
  item_id: string | null;
  description: string;
  qty: Decimal | null;
  uom: string | null;
  unit_price: Decimal | null;
  amount: Decimal | null;
  gst_pct: Decimal;
  promised_date: IsoDate | null;
  earliest_finish: IsoDate | null;
  gap: string | null;
}
export interface QuotationInternal {
  lines?: Record<
    string,
    {
      unit_cost?: Decimal;
      suggested_price?: Decimal;
      margin_pct?: Decimal;
      cost_sheet_id?: string;
      cost_lines?: { component: string; qty?: Decimal; rate?: Decimal; amount: Decimal; rate_source?: string }[];
    }
  >;
  cost_total?: Decimal;
  margin_pct?: Decimal;
  material_risk?: unknown[];
  peer_sources?: { kind: string; line: number; status: string; task_id: string; data_mode: DataMode }[];
  [k: string]: unknown;
}
export interface Quotation extends Audited {
  id: string;
  version: number;
  enquiry_id: string;
  customer_id: string | null;
  customer_name?: string | null;
  contact_email: string | null;
  status: string;
  currency: string;
  subtotal: Decimal;
  tax_total: Decimal;
  grand_total: Decimal;
  validity_days: number;
  valid_until: IsoDate | null;
  payment_terms: string | null;
  delivery_terms: string | null;
  notes: string | null;
  exclusions: string | null;
  drawing_refs: string[];
  gaps: string[];
  partial: boolean;
  policy_flags: (string | { code?: string; detail?: string; [k: string]: unknown })[];
  salesperson_id: string | null;
  content_hash: string | null;
  pdf_artifact_id: string | null;
  approval_id: string | null;
  sent_at: IsoDateTime | null;
  sent_message_id: string | null;
  workflow_id: string | null;
  revision_history: { version?: number; at?: IsoDateTime; by?: string; changes?: unknown; [k: string]: unknown }[];
  lines?: QuotationLine[];
  /** Present only for sales_head, finance and management (OQ-29, removed server-side for others). */
  internal?: QuotationInternal;
}
export interface Followup extends Audited {
  id: string;
  quotation_id: string;
  quotation_version: number;
  due_date: IsoDate;
  kind: string;
  status: string;
  draft_subject: string | null;
  draft_body: string | null;
  /** S-2: every edit of subject/body is a new content version; an approval binds one version + its hash. */
  content_version: number;
  owner_user_id: string | null;
  approval_id: string | null;
}
/** GET /sales/followups/{id}: the follow-up plus the fixed recipient and the SHA-256 of the exact message. */
export interface FollowupDetail extends Followup {
  to: string | null;
  content_hash: string;
}
/** P-04 §8 read-only authorisation record of an approval-gated outbound message (S-2 / S-3). */
export interface SendAuthorisationRecord {
  status: string;
  content_version: number;
  current_hash: string;
  approval_id: string | null;
  approvals: {
    approval_id: string;
    action: string;
    status: string;
    content_version: number;
    content_hash: string;
    requested_by: string;
    created_at: IsoDateTime;
    expires_at: IsoDateTime | null;
    decisions: { decision: string; by: string; at: IsoDateTime; roles?: string[] | null; basis?: string | null; reason?: string | null }[];
    execution_status: string | null;
    message: Record<string, unknown> | null;
    snapshot_id: number | null;
  }[];
  executions: { execution_id: string; status: string; attempts: number; approval_id: string | null; artifact_version: number | null; recipient: string | null; mode: string | null; provider_message_id: string | null; error: string | null; trace_id: string | null; created_at: IsoDateTime }[];
  history: { at: IsoDateTime; actor: string; action: string; entity: string; details: Record<string, unknown>; trace_id: string | null }[];
}
/** S-3: supplier RFQ reminder (PR-BR-07) or WF-04 delay follow-up, sent only after AP-SUP-FUP-SEND of the exact message. */
export interface SupplierFollowup extends Audited {
  id: string;
  kind: "rfq_reminder" | "delay_followup";
  supplier_id: string;
  rfq_id: string | null;
  po_id: string | null;
  delay_id: string | null;
  sequence: number;
  subject: string;
  body: string;
  attachments: { filename: string; artifact_id: string }[];
  thread_id: string | null;
  in_reply_to: string | null;
  content_version: number;
  status: string;
  approval_id: string | null;
  execution_id: string | null;
  sent_at: IsoDateTime | null;
  trace_id: string | null;
  /** Fixed by the backend from the supplier master; never typed by the user. */
  to: string | null;
  content_hash: string;
  link: string;
}
export interface PipelineReport {
  by_stage: Record<string, { count: number; value: Decimal }>;
  ageing: { opportunity_id: string; enquiry_id: string; stage: string; age_days: number; value: Decimal }[];
  totals: { open_count: number; conversion_pct: Decimal | null };
  as_of: IsoDateTime;
}
export interface PendingQuotesReport {
  items: {
    quotation_id: string;
    version: number;
    status: string;
    waiting_on: "approval" | "customer" | "sales";
    customer_id: string | null;
    grand_total: Decimal;
    valid_until: IsoDate | null;
    sent_at: IsoDateTime | null;
  }[];
}
export interface LostReport {
  count: number;
  by_reason: Record<string, number>;
  competitors: Record<string, number>;
  items: { opportunity_id: string; reason: string | null; detail: string | null; competitor: string | null; value: Decimal }[];
}
export interface RepeatCustomersReport {
  items: { customer_id: string; name: string; enquiries: number; won: number; value_won: Decimal; repeat: boolean }[];
}
export interface ActivityReport {
  date: IsoDate;
  enquiries_received: number;
  quotations_sent: number;
  enquiry_ids: string[];
  quotation_ids: string[];
}

// ------------------------------------------------------------------ procurement
export interface Shortage extends Audited {
  id: string;
  item_id: string;
  plant: string;
  required_qty: Decimal;
  available_qty: Decimal;
  incoming_qty: Decimal;
  shortage_qty: Decimal;
  uom: string;
  need_by: IsoDate | null;
  demand_ref: string | null;
  demand_status: string;
  reason: string | null;
  calculation: Record<string, unknown>;
  status: string;
  data_mode: DataMode;
  pr_id: string | null;
}
export interface PrLine extends Audited {
  id: number;
  pr_id: string;
  item_id: string | null;
  item_text: string | null;
  spec: string | null;
  shortage_qty: Decimal | null;
  qty: Decimal | null;
  uom: string | null;
  need_by: IsoDate | null;
}
export interface PurchaseRequisition extends Audited {
  id: string;
  status: string;
  source: string;
  requirement_id: string | null;
  shortage_id: string | null;
  demand_ref: string | null;
  demand_status: string;
  plant: string;
  reason: string | null;
  calculation: {
    sizing?: { moq?: Decimal; pr_qty?: Decimal; formula?: string; lot_size?: Decimal; shortage?: Decimal };
    shortage?: Record<string, unknown>;
    manual?: boolean;
    [k: string]: unknown;
  };
  missing_fields: string[];
  validation: { at?: IsoDateTime; checks?: Record<string, boolean> | { check: string; ok: boolean; detail?: string }[] };
  requested_by: string | null;
  workflow_id: string | null;
  trace_id: string | null;
  lines: PrLine[];
  rfqs: { id: string; status: string; version: number }[];
  workflow: Workflow | null;
}
export interface Supplier extends Audited, Projection {
  id: string;
  name: string;
  approved: boolean;
  email: string;
  domain: string | null;
  gstin: string | null;
  payment_terms_days: number | null;
  advance_pct: Decimal | null;
  city: string | null;
  otd_pct?: Decimal | null;
  incidents_12m?: number;
}
/** GET /suppliers?item_id= (supplier lookup for an item, PR-BR-03). */
export interface SupplierLookup {
  item_id: string;
  suppliers: {
    supplier_id: string;
    name: string;
    approved: boolean;
    lead_time_days?: number | null;
    moq?: Decimal | null;
    last_price?: Decimal | null;
    last_po_date?: IsoDate | null;
    otd_pct?: Decimal | null;
    otd_basis?: string;
    incidents_12m?: number;
    risk_flags: string[];
    [k: string]: unknown;
  }[];
  list_flags: string[];
  as_of?: IsoDateTime;
  [k: string]: unknown;
}
export interface SupplierPerformance {
  supplier_id: string;
  otd_pct: Decimal | null;
  on_time: number;
  due: number;
  open_incidents: number;
  delay_repeats: number;
  computed_at: IsoDateTime | null;
  incidents_12m?: number;
}
export interface SupplierItem extends Audited, Projection {
  id: number;
  supplier_id: string;
  item_id: string;
  approved_for_item: boolean;
  lead_time_days: number | null;
  moq: Decimal | null;
  lot_size: Decimal | null;
}
export interface PurchaseHistory extends Audited, Projection {
  id: number;
  supplier_id: string;
  item_id: string;
  po_ref: string;
  po_date: IsoDate;
  qty: Decimal;
  unit_price: Decimal;
  currency: string;
  due_date: IsoDate | null;
  received_date: IsoDate | null;
}
export interface QualityIncident extends Audited, Projection {
  id: string;
  supplier_id: string;
  item_id: string | null;
  incident_date: IsoDate;
  status: string;
  summary: string | null;
}
export interface SupplierDetail extends Supplier {
  performance: SupplierPerformance | null;
  items: SupplierItem[];
  recent_purchases: PurchaseHistory[];
  quality_incidents: QualityIncident[];
  quotations: SupplierQuotation[];
  purchase_orders: PurchaseOrder[];
  messages: { id: string; direction: string; subject: string; at: IsoDateTime; thread_id: string | null }[];
}
export interface RfqSupplier extends Audited {
  id: number;
  rfq_id: string;
  supplier_id: string;
  supplier_name: string;
  approved: boolean;
  status: string;
  email_subject: string | null;
  email_body: string | null;
  thread_id: string | null;
  sent_message_id: string | null;
  sent_at: IsoDateTime | null;
  reminders_sent: number;
  exception_reason: string | null;
}
export interface Rfq extends Audited {
  id: string;
  pr_id: string;
  status: string;
  version: number;
  due_date: IsoDate | null;
  item_id: string | null;
  qty: Decimal | null;
  uom: string | null;
  need_by: IsoDate | null;
  spec: string | null;
  delivery_place: string;
  approval_id: string | null;
  content_hash: string | null;
  workflow_id: string | null;
  suppliers: RfqSupplier[];
  quotations: SupplierQuotation[];
  comparison_id: string | null;
}
export interface SupplierQuotation extends Audited {
  id: string;
  rfq_id: string | null;
  supplier_id: string | null;
  supplier_name?: string | null;
  status: string;
  source_type: string;
  source_message_id: string | null;
  source_artifact_id: string | null;
  item_id: string | null;
  qty: Decimal | null;
  uom: string | null;
  unit_price: Decimal | null;
  currency: string | null;
  freight: Decimal | null;
  other_charges: Decimal | null;
  tax_amount: Decimal | null;
  tax_pct: Decimal | null;
  total: Decimal | null;
  lead_time_days: number | null;
  payment_terms: string | null;
  credit_days: number | null;
  advance_pct: Decimal | null;
  valid_until: IsoDate | null;
  spec_match: string | null;
  spec_deviation: string | null;
  landed_unit_cost: Decimal | null;
  landed_components: {
    formula?: string;
    goods?: Decimal;
    freight?: Decimal;
    other_charges?: Decimal;
    gst_excluded_recoverable?: Decimal;
    [k: string]: unknown;
  };
  field_sources: Record<string, string>;
  missing_fields: string[];
  conflicts: Conflict[];
  confidence: Decimal | null;
  reviewed_by: string | null;
  source_message?: { id: string; subject: string; body_text: string; from: string } | null;
}
export interface ComparisonRow extends Audited {
  id: number;
  comparison_id: string;
  supplier_quotation_id: string;
  supplier_id: string | null;
  eligible: boolean;
  ineligible_reason: string | null;
  scores: { criteria?: Record<string, Decimal | number | null>; weights?: Record<string, number>; [k: string]: unknown };
  total_score: Decimal | null;
  rank: number | null;
  recommended: boolean;
  columns: {
    supplier?: string;
    approved?: boolean;
    unit_price?: Decimal;
    landed_cost?: Decimal;
    qty?: Decimal;
    uom?: string;
    lead_time_days?: number;
    eta?: IsoDate;
    vs_need_by?: string;
    late_days?: number;
    payment_terms?: string;
    validity?: IsoDate;
    spec_match?: string;
    otd_pct?: Decimal | null;
    incidents_12m?: number | null;
    freight?: Decimal;
    other_charges?: Decimal;
    total?: Decimal;
    [k: string]: unknown;
  };
  risk_flags: string[];
}
export interface Comparison extends Audited {
  id: string;
  rfq_id: string;
  status: string;
  weights: Record<string, number>;
  recommended_supplier_id: string | null;
  recommendation_reasons: string[];
  selected_supplier_id: string | null;
  selected_quotation_id: string | null;
  selection_reason: string | null;
  selection_approval_id: string | null;
  content_hash: string | null;
  as_of: IsoDateTime | null;
  rfq: Omit<Rfq, "suppliers" | "quotations" | "comparison_id">;
  pr: { id: string; demand_status: string; demand_ref: string | null };
  rows: ComparisonRow[];
  no_response: { supplier_id: string; status: string; reminders_sent: number }[];
}
export interface PoLine extends Audited {
  id: number;
  po_id: string;
  line_no: number;
  item_id: string;
  description: string;
  qty: Decimal;
  uom: string;
  unit_price: Decimal;
  amount: Decimal;
  gst_pct: Decimal;
}
export interface PoConfirmation extends Audited {
  id: number;
  po_id: string;
  kind: string;
  eta: IsoDate | null;
  source_message_id: string | null;
  source_text: string | null;
  recorded_by: string | null;
}
export interface DelayRecord extends Audited {
  id: string;
  po_id: string;
  committed_date: IsoDate | null;
  new_eta: IsoDate | null;
  slip_days: number;
  severity: string;
  status: string;
  affected: { business_impact?: string; orders?: { id?: string; enquiry_id?: string; [k: string]: unknown }[]; alternatives?: unknown; [k: string]: unknown };
  followup_draft: string | null;
  workflow_id: string | null;
}
export interface PurchaseOrder extends Audited {
  id: string;
  version: number;
  status: string;
  supplier_id: string;
  supplier_name?: string | null;
  comparison_id: string;
  supplier_quotation_id: string;
  pr_id: string;
  currency: string;
  subtotal: Decimal;
  freight: Decimal;
  tax_total: Decimal;
  grand_total: Decimal;
  payment_terms: string | null;
  delivery_place: string | null;
  need_by: IsoDate | null;
  committed_date: IsoDate | null;
  eta: IsoDate | null;
  content_hash: string | null;
  approval_id: string | null;
  pdf_artifact_id: string | null;
  sent_at: IsoDateTime | null;
  sent_message_id: string | null;
  thread_id: string | null;
  erp_ref: string | null;
  workflow_id: string | null;
  lines?: PoLine[];
  confirmations?: PoConfirmation[];
  delays?: DelayRecord[];
}
export interface ProcPendingReport {
  rfqs_awaiting: { rfq_id: string; supplier_id: string; sent_at: IsoDateTime | null; due_date: string; age_days: number | null; overdue: boolean }[];
  pos_open: { po_id: string; supplier_id: string; status: string; grand_total: Decimal; committed_date: string | null; eta: string | null; need_by: string | null }[];
  quotes_needing_review: { supplier_quotation_id: string; supplier_id: string | null; status: string; rfq_id: string | null }[];
  as_of: IsoDateTime;
}
export interface SupplierPerformanceReport {
  items: { supplier_id: string; name: string; approved: boolean; otd_pct: Decimal | null; on_time: number; due: number; incidents_12m: number; open_incidents: number }[];
}
export interface PriceVariationReport {
  items: { supplier_id: string; item_id: string; previous: Decimal; previous_po: string; latest: Decimal; latest_po: string; variation_pct: Decimal }[];
}
export interface ExpectedDeliveriesReport {
  items: { po_id: string; supplier_id: string; eta: string; need_by: string; late_vs_need_by: boolean }[];
}

// ------------------------------------------------------------------ approvals
export type ApprovalAction = "AP-QUO-SEND" | "AP-DISC" | "AP-DEL-COMMIT" | "AP-RFQ-SEND" | "AP-SUP-SELECT" | "AP-PO-ISSUE" | string;
export interface ApprovalDecision {
  at?: IsoDateTime;
  by?: string;
  on_behalf_of?: string | null;
  decision: string;
  stage?: number;
  reason?: string | null;
}
export interface Approval extends Audited {
  id: string;
  action: ApprovalAction;
  status: string;
  band: string | null;
  amount: Decimal | null;
  currency: string;
  artifact_type: string;
  artifact_id: string;
  artifact_version: number;
  artifact_hash: string;
  required_roles: string[][];
  stage: number;
  requested_by: string;
  requested_for_user: string | null;
  decisions: ApprovalDecision[];
  expires_at: IsoDateTime | null;
  decided_at: IsoDateTime | null;
  execution_status: string | null;
  workflow_id: string | null;
  related: Record<string, string>;
  trace_id: string | null;
  snapshot_id: number | null;
  actionable: boolean;
  current_stage_roles: string[];
  sla_due_at?: IsoDateTime | null;
  sla_breached_at?: IsoDateTime | null;
  sla?: SlaClock | null;
  /** set while execution_status is "deferred" (send window, P-01 §11) */
  send_deferred_until?: IsoDateTime | null;
}
export interface ApprovalDetail extends Approval {
  package: Record<string, unknown>;
  current_artifact_hash?: string;
  artifact_changed: boolean | null;
}

// ------------------------------------------------------------------ platform
export interface Capability {
  name: string;
  level: string;
  description: string;
  paused: boolean;
  pause_reason: string | null;
}
export interface AgentStatus {
  agent_id: string;
  name: string;
  stub: boolean;
  paused: boolean;
  pause_reason: string | null;
  capabilities: Capability[];
  task_counts: Record<string, number>;
  llm_tool_allowlist: string[];
}
export interface AgentsResponse {
  agents: AgentStatus[];
  emergency_stop: boolean;
  jobs: { job_id: string; locked_by: string | null; locked_until: string | null; last_run_at: string | null; last_status: string | null; last_detail: string | null }[];
}
export interface TaskEnvelope {
  status?: string;
  summary?: string;
  confidence?: number | string | null;
  data_mode?: DataMode;
  missing_fields?: string[];
  data?: unknown;
  [k: string]: unknown;
}
export interface Task extends Audited {
  id: string;
  agent_id: string;
  capability: string;
  status: string;
  priority: number;
  input?: Record<string, unknown>;
  result?: TaskEnvelope | null;
  error: Record<string, unknown> | null;
  attempts: number;
  max_attempts: number;
  not_before: IsoDateTime | null;
  lease_owner: string | null;
  lease_expires_at: IsoDateTime | null;
  timeout_s: number;
  deadline_at: IsoDateTime | null;
  idempotency_key: string | null;
  workflow_id: string | null;
  workflow_step: string | null;
  parent_task_id: string | null;
  requested_by: string | null;
  trace_id: string | null;
  started_at: IsoDateTime | null;
  finished_at: IsoDateTime | null;
  sla_due_at?: IsoDateTime | null;
  sla_breached_at?: IsoDateTime | null;
  sla?: SlaClock | null;
}
export interface LlmRun {
  id: number;
  task_id: string | null;
  agent_id: string | null;
  purpose: string;
  provider: string;
  model: string;
  prompt_hash: string;
  input_tokens: number;
  output_tokens: number;
  cost_inr: Decimal;
  latency_ms: number;
  status: string;
  error: string | null;
  trace_id: string | null;
  skills: unknown[] | null;
  created_at: IsoDateTime;
}
export interface ToolCall {
  id: number;
  task_id: string | null;
  agent_id: string | null;
  tool_id: string;
  tool_name: string;
  status: string;
  error_code: string | null;
  attempts: number;
  latency_ms: number;
  input_digest: string | null;
  trace_id: string | null;
  created_at: IsoDateTime;
}
export interface TaskDetail extends Task {
  tool_calls: ToolCall[];
  llm_runs: LlmRun[];
}
export interface EventRecord {
  id: string;
  event_type: string;
  occurred_at: IsoDateTime;
  producer: string;
  workflow_id: string | null;
  trace_id: string | null;
  severity: string;
  entity_type: string | null;
  entity_id: string | null;
  entity_version: number | null;
  data_mode: DataMode;
  data: Record<string, unknown>;
  dispatched: boolean;
  dead_letter: boolean;
  last_error: string | null;
}
export interface Trace {
  trace_id: string;
  workflows: Workflow[];
  tasks: Task[];
  events: EventRecord[];
  approvals: Approval[];
  audit: AuditEntry[];
}
export interface Metrics {
  tasks_by_status: Record<string, number>;
  queue_depth: number;
  queue_oldest_age_s: number;
  approvals_pending: number;
  llm_calls: number;
  llm_cost_inr: Decimal;
  tool_errors: number;
  events_dead_letter: number;
  workflows_by_status: Record<string, number>;
}
/** GET /policies entry (S-5): value in force plus version metadata and whether the caller may edit it. */
export interface PolicyEntry {
  key?: string;
  value: Record<string, unknown>;
  description: string;
  /** Approval authority / commercial rule: needs policies.financial_write and a sign-off reference. */
  financial?: boolean;
  version?: number;
  effective_from?: IsoDateTime | null;
  row_version?: number;
  updated_by?: string | null;
  updated_at?: IsoDateTime | null;
  can_edit?: boolean;
  edit_permission?: string;
  /** Some values hidden for this role (e.g. the margin floor without cost visibility). */
  masked?: boolean;
  requires_sign_off?: boolean;
  versioned?: boolean;
  scheduled?: { version: number; effective_from: IsoDateTime; created_by: string } | null;
}
export interface PolicyVersionEntry {
  key: string;
  version: number;
  value: Record<string, unknown>;
  previous_value: Record<string, unknown> | null;
  effective_from: IsoDateTime;
  reason: string;
  sign_off_ref: string | null;
  created_by: string;
  created_at: IsoDateTime;
  state: "active" | "superseded" | "scheduled" | "due";
}
export type Policies = Record<string, PolicyEntry>;
export interface AuditEntry {
  id: number;
  ts: IsoDateTime;
  actor: string;
  actor_type: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown>;
  trace_id: string | null;
  ip: string | null;
  prev_hash: string;
  hash: string;
}
export interface Notification {
  id: number;
  user_id: string | null;
  role: string | null;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  dedupe_key: string | null;
  read: boolean;
  created_at: IsoDateTime;
}
export interface NotificationsResponse {
  items: Notification[];
  unread: number;
}
export interface SkillSummary {
  id: string;
  name: string;
  version: string;
  kind: string;
  description: string;
  agents: string[];
  requirement_ids: string[];
  owner: string;
  required: boolean;
  capabilities: string[];
  purposes: string[];
  always_include_for: string[];
  includes: string[];
  allowed_tools: string[];
  model_tier: string | null;
  approval_actions: string[];
  enabled: boolean;
  disabled_reason: string | null;
  executions: number;
  errors: number;
  last_execution_at: IsoDateTime | null;
  has_eval: boolean;
}
export interface SkillExecution {
  id: number;
  skill_id: string;
  skill_name: string;
  skill_version: string;
  agent_id: string;
  capability: string | null;
  purpose: string | null;
  task_id: string | null;
  trace_id: string | null;
  provider: string | null;
  model: string | null;
  llm_calls: number;
  tools_invoked: string[];
  tools_denied: string[];
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
  status: string;
  error_code: string | null;
  created_at: IsoDateTime;
}
export interface SkillDetail extends SkillSummary {
  content_hash: string;
  sections: Record<string, string>;
  files: string[];
  recent_executions: SkillExecution[];
}

// ------------------------------------------------------------------ Stage 2 dashboard aggregates (M-10)
/** Server SQL aggregates for the dashboard tiles. null = not available to this user / not configured (see unavailable). */
export interface DashboardSummary<M extends string> {
  metrics: Record<M, number | string | null>;
  unavailable: Partial<Record<M, string>>;
  scope: "all" | "own";
  as_of: IsoDateTime;
}
export type SalesSummary = DashboardSummary<
  "enquiries_today" | "quotations_sent_today" | "needs_info" | "awaiting_approval" | "awaiting_customer" | "followups_due"
  | "open_opportunities" | "pipeline_value_open" | "enquiries_sla_overdue" | "approvals_sla_overdue"
>;
export type ProcurementSummary = DashboardSummary<
  "open_shortages" | "shortages_without_pr" | "open_prs" | "rfq_replies_outstanding" | "rfq_replies_overdue" | "quotes_to_review"
  | "pos_unconfirmed" | "open_delays" | "open_po_value" | "approvals_pending" | "approvals_sla_overdue"
>;

/** P-02 §10 Daily Activity Summary (JOB-08, 19:00 IST): exactly six sections, figures computed by the API. */
export interface DailySummaryListItem { id: string; agent_id: string; date: string; created_at: IsoDateTime }
export interface DailySummaryKpi {
  value: number | null;
  target: string;
  source: string;
  unavailable?: string;
  sample?: number;
  basis?: string;
  oldest_days?: number | null;
}
export interface DailySummaryRef { type: "task" | "approval" | "workflow"; id: string; due_at: IsoDateTime; entity?: string }
export interface DailySummary {
  id: string;
  agent_id: string;
  sha256: string;
  date: string;
  as_of: IsoDateTime;
  timezone: string;
  completed_tasks: { count: number; key_ids: string[]; task_ids: string[] };
  pending_tasks: {
    count: number;
    oldest: { task_id: string; capability: string; created_at: IsoDateTime; age_s: number } | null;
    sla_risk: { overdue_count: number; overdue: DailySummaryRef[]; running_with_deadline: number; next_due_at: IsoDateTime | null };
  };
  failed_tasks: { count: number; reasons: { code: string; count: number; task_ids: string[] }[] };
  /** A-S2-SUM-1 (revised in Stage 3): P1/P2 is not recorded by the platform, so it is reported as unavailable; open SLA
   *  breaches and high-severity events are separate lists, never added together into one "critical" figure. */
  critical_alerts: {
    p1_p2: { count: number | null; items: never[]; unavailable: string };
    open_sla_breaches: { count: number; items: DailySummaryRef[] };
    high_severity_events: { count: number; items: { kind: string; id: string; entity: string | null; at: IsoDateTime; severity: string }[] };
  };
  recommendations: { count: number; items: ({ type: "approval"; id: string; action: string; artifact: string; since: IsoDateTime } | { type: "workflow_waiting_human"; id: string; entity: string | null; wait: string | null })[] };
  performance: Record<string, DailySummaryKpi>;
}
