/**
 * MOCK DATA - development only, never bundled in production (see main.tsx / app/config/env.ts).
 * A snapshot of the Chapter 13 (XWF-01) scenario on 10-Dec-2026: QUO-2026-0142 waits for AP-QUO-SEND, RFQ-2026-0121
 * has three replies and CMP-2026-0061 recommends SUP-011 while demand is still provisional. Figures are copied from the
 * backend scenario test (tests/test_xwf01_scenario.py); the browser does not calculate them.
 */
import type {
  SlaClock,
  Approval, ApprovalDetail, AuditEntry, Comparison, Customer, EnquiryDetail, EnquiryLine, EventRecord, Followup, Item, MailMessage,
  Notification, Opportunity, Policies, PurchaseOrder, PurchaseRequisition, Quotation, Rfq, SessionUser, Shortage, SkillSummary, Supplier,
  SupplierFollowup, SupplierQuotation, Task, Thread, Workflow,
} from "@/api/types";

// Mirror of agent-backend app/core/security.py PERMISSIONS. platform_admin holds every permission (ADR-025): it is
// added to each row below by code, exactly as the backend does.
export const ADMIN_ROLE = "platform_admin";
export const isAdmin = (roles: string[] | undefined | null) => !!roles?.includes(ADMIN_ROLE);
export const ROLE_PERMS: Record<string, string[]> = {
  "sales.read": ["sales_exec", "sales_head", "management", "finance", "agent_operator", "auditor", "platform_admin"],
  "sales.write": ["sales_exec", "sales_head"],
  "sales.all_rows": ["sales_head", "management", "finance", "agent_operator", "auditor", "platform_admin"],
  "sales.cost_view": ["sales_head", "finance", "management"],
  "customer.ar_view": ["sales_head", "finance", "management"],
  "finance.override": ["finance"],
  "procurement.read": ["purchase_exec", "purchase_manager", "management", "finance", "stores", "quality", "agent_operator", "auditor", "platform_admin"],
  "procurement.write": ["purchase_exec", "purchase_manager"],
  "procurement.select": ["purchase_exec", "purchase_manager"],
  "procurement.grn": ["stores", "purchase_manager"],
  "approvals.read": ["sales_exec", "sales_head", "management", "finance", "purchase_exec", "purchase_manager", "agent_operator", "auditor", "platform_admin"],
  "approvals.decide": ["sales_exec", "sales_head", "management", "finance", "purchase_exec", "purchase_manager"],
  "agents.read": ["agent_operator", "platform_admin", "management", "sales_head", "purchase_manager", "auditor"],
  "agents.control": ["agent_operator", "platform_admin"],
  emergency_stop: ["agent_operator", "platform_admin", "management"],
  "policies.read": ["platform_admin", "agent_operator", "sales_head", "purchase_manager", "management", "finance", "auditor"],
  "policies.write": ["platform_admin"],
  "policies.financial_write": ["finance", "management"],
  "policies.margin_view": ["sales_head", "finance", "management", "auditor"],
  "audit.read": ["auditor", "platform_admin", "management", "finance"],
  "mail.simulate": ["platform_admin", "agent_operator", "sales_exec", "sales_head", "purchase_exec", "purchase_manager"],
  // Standalone master data (backend app/core/security.py, ASSUMPTION A-MD-1)
  "masterdata.customer_write": ["sales_head"],
  "masterdata.credit_write": ["finance"],
  "masterdata.item_write": ["purchase_manager", "sales_head"],
  "masterdata.supplier_write": ["purchase_manager"],
  "masterdata.inventory_write": ["stores", "purchase_manager"],
  "masterdata.price_write": ["finance"],
  "masterdata.purchase_price_write": ["purchase_manager"],
  "masterdata.fx_write": ["finance"],
  "masterdata.bom_write": ["purchase_manager"],
  "masterdata.routing_write": ["finance"],
};
for (const roles of Object.values(ROLE_PERMS)) if (!roles.includes(ADMIN_ROLE)) roles.push(ADMIN_ROLE);

const USERS: [string, string, string, string[]][] = [
  ["USR-SE-03", "sales.exec@company.example", "Sales Executive (demo)", ["sales_exec"]],
  ["USR-SE-04", "sales.exec2@company.example", "Sales Executive 2 (demo)", ["sales_exec"]],
  ["USR-SH-01", "sales.head@company.example", "Sales Head (demo)", ["sales_head"]],
  ["USR-MD-01", "md@company.example", "Managing Director (demo)", ["management"]],
  ["USR-FN-01", "finance@company.example", "Finance (demo)", ["finance"]],
  ["USR-PE-01", "purchase.exec@company.example", "Purchase Executive (demo)", ["purchase_exec"]],
  ["USR-PM-01", "purchase.manager@company.example", "Purchase Manager (demo)", ["purchase_manager"]],
  ["USR-ST-01", "stores@company.example", "Stores (demo)", ["stores"]],
  ["USR-OP-01", "operator@company.example", "Agent Operator (demo)", ["agent_operator"]],
  ["USR-AD-01", "admin@company.example", "Platform Admin (demo)", ["platform_admin"]],
  ["USR-AU-01", "auditor@company.example", "Auditor (demo)", ["auditor"]],
];
export const users: SessionUser[] = USERS.map(([id, email, name, roles]) => ({
  id,
  email,
  name,
  roles,
  delegate_to: null,
  delegate_until: null,
  permissions: Object.entries(ROLE_PERMS)
    .filter(([, r]) => r.some((x) => roles.includes(x)))
    .map(([p]) => p),
}));

const T0 = "2026-12-01T04:30:00Z";
const a = (at = T0, by: string | null = "AG-02") => ({ created_at: at, created_by: by, updated_at: at, updated_by: by, row_version: 1 });
const sim = { data_mode: "simulated" as const, source_system: "fixture", as_of: "2026-12-10T04:30:00Z" };

export const items: Item[] = [
  { id: "ALU-HSG-120", description: "Aluminium motor housing 120 mm, 6063-T6, anodised", item_type: "FG", uom: "pcs", make_or_buy: "make", spec: "6063-T6, anodised", drawing_ref: "KMS-HSG-120", aliases: ["motor housing 120"], hsn: "7616", gst_pct: "18", active: true, ...a(), ...sim },
  { id: "ALU-CVR-080", description: "Aluminium end cover 80 mm, 6061-T6", item_type: "FG", uom: "pcs", make_or_buy: "make", spec: "6061-T6", drawing_ref: null, aliases: ["end cover 80"], hsn: null, gst_pct: "18", active: true, ...a(), ...sim },
  { id: "ALU-6063-BILLET", description: "Aluminium billet 6063-T6", item_type: "RM", uom: "kg", make_or_buy: "buy", spec: "Aluminium billet 6063-T6, mill test certificate required", drawing_ref: null, aliases: [], hsn: null, gst_pct: "18", active: true, ...a(), ...sim },
];

export const customers: Customer[] = [
  { id: "CUST-0042", name: "Kaveri Motion Systems Pvt Ltd", gstin: "33AABCK1234F1Z5", domain: "kaverimotion.example", phone: "+91 44 4000 1042", city: "Chennai", owner_user_id: "USR-SE-03", credit_hold: false, credit_override_until: null, outstanding_ar: "125000.00", payment_terms: "30 days from invoice", segment: "OEM", ...a(), ...sim },
  { id: "CUST-0057", name: "Deccan Pumps Ltd", gstin: "36AAACD5678G1Z2", domain: "deccanpumps.example", phone: null, city: "Hyderabad", owner_user_id: "USR-SE-04", credit_hold: true, credit_override_until: null, outstanding_ar: "940000.00", payment_terms: "30 days from invoice", segment: "OEM", ...a(), ...sim },
  { id: "CUST-0063", name: "Vaigai Electricals Pvt Ltd", gstin: "33AAFCV4321K1Z9", domain: "vaigaielec.example", phone: null, city: "Madurai", owner_user_id: "USR-SE-03", credit_hold: false, credit_override_until: null, outstanding_ar: "0.00", payment_terms: "30 days from invoice", segment: "Distributor", ...a(), ...sim },
];

export const suppliers: Supplier[] = [
  { id: "SUP-011", name: "Nilgiri Alloys Pvt Ltd", approved: true, email: "sales@nilgirialloys.example", domain: "nilgirialloys.example", gstin: null, payment_terms_days: 30, advance_pct: null, city: "Coimbatore", otd_pct: "93.94", incidents_12m: 1, ...a(), ...sim },
  { id: "SUP-019", name: "Palar Metals LLP", approved: true, email: "quotes@palarmetals.example", domain: "palarmetals.example", gstin: null, payment_terms_days: 45, advance_pct: null, city: "Vellore", otd_pct: "81.00", incidents_12m: 3, ...a(), ...sim },
  { id: "SUP-044", name: "Konkan Non-Ferrous", approved: false, email: "sales@konkannf.example", domain: "konkannf.example", gstin: null, payment_terms_days: null, advance_pct: "50", city: "Ratnagiri", otd_pct: null, incidents_12m: 0, ...a(), ...sim },
];

export const ENQUIRY_TEXT = `Dear Sales Team,

Please quote for the following requirement.

Item: Aluminium motor housing 120 mm, 6063-T6, anodised (our drawing KMS-HSG-120 Rev C attached)
Quantity: 500 pcs
Delivery: DAP Hosur, required by 30-Dec-2026
Please send your quotation by 9-Dec-2026. Our budget is around Rs 480 per piece.

Regards,
Priya Raman
Purchase, Kaveri Motion Systems Pvt Ltd
GSTIN 33AABCK1234F1Z5
`;

const SUP044 =
  "Dear Purchase Team,\n\nRef: RFQ RFQ-2026-0121\n\nOur offer for Aluminium billet 6063-T6, as per your spec, mill test certificate will be provided.\nQuantity: 100 kg\nUnit price: 265.00 per kg\nFreight: 2000\nGST @18%: 5130\nTotal: 33630\nLead time: 5 days\nPayment: 50% advance, balance before dispatch\nValid till 15-Dec-2026\n\nRegards,\nKonkan Non-Ferrous\n";

export const messages: MailMessage[] = [
  {
    id: "MSG-2026-0001", provider_message_id: "<kms-0001@kaverimotion.example>", mailbox: "sales", direction: "in", thread_id: "THR-2026-0001", in_reply_to: null,
    from_addr: "priya.raman@kaverimotion.example", to_addrs: ["sales@company.example"], cc_addrs: [], subject: "RFQ - Aluminium motor housing 120 mm - 500 pcs",
    body_text: ENQUIRY_TEXT, snippet: ENQUIRY_TEXT.slice(0, 160), attachment_ids: [], received_at: T0, classification: "enquiry", classification_confidence: "0.96",
    party_type: "customer", party_id: "CUST-0042", linked_entity_type: "enquiry", linked_entity_id: "ENQ-2026-000418", source: "simulator", processed: true, ...a(),
  },
  {
    id: "MSG-2026-0007", provider_message_id: "<sup044@konkannf.example>", mailbox: "purchase", direction: "in", thread_id: "THR-2026-0004", in_reply_to: null,
    from_addr: "sales@konkannf.example", to_addrs: ["purchase@company.example"], cc_addrs: [], subject: "Re: RFQ RFQ-2026-0121", body_text: SUP044, snippet: SUP044.slice(0, 160),
    attachment_ids: [], received_at: "2026-12-08T09:55:00Z", classification: "supplier_quotation", classification_confidence: "0.93", party_type: "supplier", party_id: "SUP-044",
    linked_entity_type: "rfq", linked_entity_id: "RFQ-2026-0121", source: "simulator", processed: true, ...a("2026-12-08T09:55:00Z", "AG-04"),
  },
  {
    id: "MSG-2026-0003", provider_message_id: "<quo-0131@company.example>", mailbox: "sales", direction: "out", thread_id: "THR-2026-0002", in_reply_to: null,
    from_addr: "sales@company.example", to_addrs: ["priya.raman@kaverimotion.example"], cc_addrs: [], subject: "Quotation QUO-2026-0131 - Aluminium end cover 120 mm",
    body_text: "Dear Ms Raman,\n\nPlease find attached our quotation QUO-2026-0131.\n\nSales team", snippet: "Please find attached our quotation QUO-2026-0131.",
    attachment_ids: [], received_at: "2026-11-25T05:00:00Z", classification: null, classification_confidence: null, party_type: "customer", party_id: "CUST-0042",
    linked_entity_type: "quotation", linked_entity_id: "QUO-2026-0131", source: "simulator", processed: true, ...a("2026-11-25T05:00:00Z", "USR-SE-03"),
  },
];
export const threads: Thread[] = [
  { id: "THR-2026-0001", mailbox: "sales", subject: messages[0].subject, party_type: "customer", party_id: "CUST-0042", entity_type: "enquiry", entity_id: "ENQ-2026-000418", messages: [messages[0]], ...a() },
  { id: "THR-2026-0002", mailbox: "sales", subject: "Quotation QUO-2026-0131 - Aluminium end cover 120 mm", party_type: "customer", party_id: "CUST-0042", entity_type: "quotation", entity_id: "QUO-2026-0131", messages: [], ...a("2026-11-25T05:00:00Z") },
  { id: "THR-2026-0004", mailbox: "purchase", subject: messages[1].subject, party_type: "supplier", party_id: "SUP-044", entity_type: "rfq", entity_id: "RFQ-2026-0121", messages: [messages[1]], ...a() },
];

export const workflows: Workflow[] = [
  {
    id: "WF-2026-0001", definition: "WF-01", status: "waiting", current_step: "quote_approval", wait_kind: "approval", wait_key: "approval:APR-2026-0301", wake_at: null, trace_id: "trc-ch13-0001", parent_workflow_id: null,
    entity_type: "enquiry", entity_id: "ENQ-2026-000418",
    steps: [
      { at: "2026-12-01T04:30:05Z", step: "classify", outcome: "enquiry" },
      { at: "2026-12-01T04:30:20Z", step: "extract", outcome: "completed" },
      { at: "2026-12-01T04:31:10Z", step: "peers", outcome: "completed_with_gaps" },
      { at: "2026-12-01T04:31:40Z", step: "draft_quote", outcome: "completed" },
      { at: "2026-12-01T04:31:45Z", step: "quote_approval", outcome: "waiting" },
    ],
    ...a(),
  },
  {
    id: "WF-2026-0002", definition: "WF-02", status: "waiting", current_step: "selection", wait_kind: "human", wait_key: "comparison.selected:CMP-2026-0061", wake_at: null, trace_id: "trc-ch13-0001", parent_workflow_id: "WF-2026-0001",
    entity_type: "purchase_requisition", entity_id: "PR-2026-0087",
    steps: [
      { at: "2026-12-01T04:31:20Z", step: "pr_validate", outcome: "validated" },
      { at: "2026-12-01T04:32:00Z", step: "rfq_draft", outcome: "completed" },
      { at: "2026-12-02T05:00:00Z", step: "rfq_send", outcome: "completed" },
      { at: "2026-12-10T04:30:00Z", step: "compare", outcome: "recommended" },
    ],
    ...a(T0, "AG-04"),
  },
];

const enqLine: EnquiryLine = {
  id: 1, enquiry_id: "ENQ-2026-000418", line_no: 1, item_id: "ALU-HSG-120", product_text: "Aluminium motor housing 120 mm, 6063-T6, anodised", specifications: "6063-T6, anodised",
  drawing_refs: ["KMS-HSG-120 Rev C"], qty: "500", uom: "pcs", target_price: "480", match_confidence: "0.94",
  availability: {
    status: "completed", task_id: "TSK-2026-0003", data_mode: "simulated",
    data: { item_id: "ALU-HSG-120", plant: "P1", on_hand: "380", reserved: "60", blocked: "20", rejected: "0", available: "300", required: "500", shortage_qty: "200", incoming_within_need_by: "0", uom: "pcs", as_of: "2026-12-01T04:30:40Z", formula: "available = on_hand - reserved - blocked - rejected" },
  },
  leadtime: { status: "completed", task_id: "TSK-2026-0004", data_mode: "simulated", data: { earliest_finish: "2026-12-24", formula: "material 18-Dec + setup 1 d + 200 / 50 per day" } },
  pricing: { status: "completed", task_id: "TSK-2026-0005", data_mode: "simulated", data: { cost_total: "411.90", suggested_price: "528.0000", margin_pct: "21.99", cost_sheet_id: "CS-2026-0907" } },
  supply: { status: "completed_with_gaps", task_id: "TSK-2026-0006", data_mode: "simulated", missing_fields: [], materials: [{ item_id: "ALU-6063-BILLET", shortage_qty: "68", uom: "kg", need_by: "2026-12-18", shortage_id: "SHT-2026-0001" }] },
  ...a(),
};

export const quotations: Quotation[] = [
  {
    id: "QUO-2026-0142", version: 1, enquiry_id: "ENQ-2026-000418", customer_id: "CUST-0042", customer_name: "Kaveri Motion Systems Pvt Ltd", contact_email: "priya.raman@kaverimotion.example",
    status: "pending_approval", currency: "INR", subtotal: "264000.00", tax_total: "47520.00", grand_total: "311520.00", validity_days: 30, valid_until: "2026-12-31",
    payment_terms: "30 days from invoice", delivery_terms: "DAP Hosur", notes: null, exclusions: null, drawing_refs: ["KMS-HSG-120 Rev C"], gaps: [], partial: false,
    policy_flags: [{ code: "MARGIN_OK", detail: "Margin 21.99 % is above the 18 % minimum" }], salesperson_id: "USR-SE-03",
    content_hash: "9f2c4e1a7b3d5c8e0a6f4b2d1c9e7a5b3f1d8c6e4a2b0d9f7e5c3a1b8d6f4e2c", pdf_artifact_id: "ART-2026-0001", approval_id: "APR-2026-0301",
    sent_at: null, sent_message_id: null, workflow_id: "WF-2026-0001", revision_history: [],
    lines: [
      { id: 1, quotation_id: "QUO-2026-0142", line_no: 1, item_id: "ALU-HSG-120", description: "Aluminium motor housing 120 mm, 6063-T6, anodised", qty: "500", uom: "pcs", unit_price: "528.0000", amount: "264000.00", gst_pct: "18", promised_date: "2026-12-30", earliest_finish: "2026-12-24", gap: null, ...a() },
    ],
    internal: { cost_total: "205950.00", margin_pct: "21.99", lines: { "1": { unit_cost: "411.90", suggested_price: "528.0000", margin_pct: "21.99", cost_sheet_id: "CS-2026-0907" } } },
    ...a("2026-12-01T04:31:40Z"),
  },
];

// S-2 fixture: an earlier quotation already sent to the customer, so its T+3 follow-up is due (simulated mailbox).
quotations.push({
  ...quotations[0], id: "QUO-2026-0131", enquiry_id: "ENQ-2026-000401", status: "sent", subtotal: "84000.00", tax_total: "15120.00", grand_total: "99120.00",
  valid_until: "2026-12-25", approval_id: "APR-2026-0288", sent_at: "2026-11-25T05:00:00Z", sent_message_id: "<quo-0131@company.example>", pdf_artifact_id: null,
  content_hash: "0131aa55e2c4f6a8b0d2e4f6a8c0e2a4c6e8a0c2e4f6a8b0d2e4f6a8c0e2a4c6", workflow_id: null,
  lines: (quotations[0].lines ?? []).map((l) => ({ ...l, quotation_id: "QUO-2026-0131", item_id: "ALU-CVR-120", description: "Aluminium end cover 120 mm", qty: "400", unit_price: "210.0000", amount: "84000.00" })),
  ...a("2026-11-25T04:40:00Z", "USR-SE-03"),
});

export const opportunities: Opportunity[] = [
  {
    id: "OPP-2026-0001", enquiry_id: "ENQ-2026-000418", customer_id: "CUST-0042", customer_name: "Kaveri Motion Systems Pvt Ltd", stage: "quoted", value: "311520.00", currency: "INR",
    owner_user_id: "USR-SE-03", lost_reason: null, lost_detail: null, competitor: null, customer_po_ref: null, sales_order_ref: null,
    stage_history: [
      { at: T0, by: "AG-02", from: "new", to: "qualified" },
      { at: "2026-12-01T04:31:45Z", by: "AG-02", from: "qualified", to: "quoted" },
    ],
    ...a(),
  },
];

export const enquiries: EnquiryDetail[] = [
  {
    id: "ENQ-2026-000418", status: "quoted", customer_id: "CUST-0042", customer_text: "Kaveri Motion Systems Pvt Ltd", customer_name: "Kaveri Motion Systems Pvt Ltd",
    contact_name: "Priya Raman", contact_email: "priya.raman@kaverimotion.example", owner_user_id: "USR-SE-03", source_message_id: "MSG-2026-0001", thread_id: "THR-2026-0001",
    delivery_place: "DAP Hosur", incoterms: "DAP", need_by: "2026-12-30", quote_by: "2026-12-09", repeat_flag: false, missing_fields: [], conflicts: [], confidence: "0.94",
    sources: [{ kind: "email", ref: "MSG-2026-0001" }], match_method: "gstin", workflow_id: "WF-2026-0001", trace_id: "trc-ch13-0001", products: "Aluminium motor housing 120 mm × 500 pcs",
    extraction: { confidence: 0.94, gstin: "33AABCK1234F1Z5", provider: "fixture", model: "fixture-extractor", suspected_instructions: [] },
    lines: [enqLine], source_message: messages[0], customer: null,
    quotation: { id: "QUO-2026-0142", version: 1, status: "pending_approval", grand_total: "311520.00" }, workflow: workflows[0], opportunity: opportunities[0],
    sla: { segment: "quote_pack", state: "met", due_at: "2026-12-01T08:30:40Z", breached_at: null, basis: "elapsed", age_s: 65, overdue_s: 0 },
    ...a(),
  },
];

const fup = (id: string, kind: string, due: string, status: string, subject: string | null, body: string | null): Followup => ({
  id, quotation_id: "QUO-2026-0131", quotation_version: 1, due_date: due, kind, status, draft_subject: subject, draft_body: body, content_version: 1,
  owner_user_id: "USR-SE-03", approval_id: null, ...a("2026-11-28T04:00:00Z"),
});
export const followups: Followup[] = [
  fup("FUP-2026-0011", "T+3", "2026-11-28", "drafted", "Re: Quotation QUO-2026-0131 - Aluminium end cover 120 mm",
    "Dear Ms Raman,\n\nFollowing up on our quotation QUO-2026-0131 sent on 25-Nov-2026. It is valid until 25-Dec-2026.\nPlease let us know if you have any questions.\n\nSales team"),
  fup("FUP-2026-0009", "T+7", "2026-12-02", "cancelled", "Re: Quotation QUO-2026-0124", "Earlier follow-up, closed when the quotation was revised."),
];

/** S-3 fixtures: an RFQ reminder for a supplier that has not replied and a delay follow-up on a late PO. */
const sfu = (id: string, kind: SupplierFollowup["kind"], supplier: string, ref: { rfq_id?: string; po_id?: string; delay_id?: string }, subject: string, body: string, thread: string | null): SupplierFollowup => ({
  id, kind, supplier_id: supplier, rfq_id: ref.rfq_id ?? null, po_id: ref.po_id ?? null, delay_id: ref.delay_id ?? null, sequence: 1, subject, body, attachments: [],
  thread_id: thread, in_reply_to: null, content_version: 1, status: "drafted", approval_id: null, execution_id: null, sent_at: null, trace_id: "trc-sfu-0001",
  to: null, content_hash: "", link: ref.rfq_id ? `/procurement/rfqs/${ref.rfq_id}` : `/procurement/delays/${ref.delay_id}`, ...a("2026-12-08T03:30:00Z", "AG-04"),
});
export const supplierFollowups: SupplierFollowup[] = [
  sfu("SFU-2026-0001", "rfq_reminder", "SUP-011", { rfq_id: "RFQ-2026-0124" }, "Re: RFQ RFQ-2026-0124 - Aluminium billet 6061 - 60 kg",
    "Dear Nilgiri Alloys Pvt Ltd,\n\nA reminder that your quotation for RFQ RFQ-2026-0124 is due on 09-Dec-2026.\n\nPurchase team", "THR-2026-0006"),
  sfu("SFU-2026-0002", "delay_followup", "SUP-019", { po_id: "PO-2026-0450", delay_id: "DLY-2026-0007" }, "Re: PO PO-2026-0450",
    "Dear Palar Metals LLP,\n\nPO PO-2026-0450 was due on 05-Dec-2026 and has not been confirmed as dispatched. Please share a revised date.\n\nPurchase team", "THR-2026-0007"),
];

export const shortages: Shortage[] = [
  {
    id: "SHT-2026-0001", item_id: "ALU-6063-BILLET", plant: "P1", required_qty: "168", available_qty: "100", incoming_qty: "0", shortage_qty: "68", uom: "kg", need_by: "2026-12-18",
    demand_ref: "ENQ-2026-000418", demand_status: "provisional", reason: "BOM 0.80 kg × 200 pcs + 5 % scrap", calculation: { formula: "required = 200 × 0.80 × 1.05 = 168; shortage = 168 - 100 = 68" },
    status: "pr_raised", data_mode: "simulated", pr_id: "PR-2026-0087", ...a(T0, "AG-03"),
  },
];

export const requisitions: PurchaseRequisition[] = [
  {
    id: "PR-2026-0087", status: "rfq_open", source: "shortage", requirement_id: null, shortage_id: "SHT-2026-0001", demand_ref: "ENQ-2026-000418", demand_status: "provisional", plant: "P1",
    reason: "Raw-material shortage for ENQ-2026-000418", calculation: { sizing: { shortage: "68", moq: "100", lot_size: "50", pr_qty: "100", formula: "max(MOQ 100, ceil(68 / 50) × 50) = 100" } },
    missing_fields: [],
    validation: { at: "2026-12-01T04:31:25Z", checks: [{ check: "item_known", ok: true }, { check: "qty_positive", ok: true }, { check: "need_by_future", ok: true }, { check: "approved_supplier_exists", ok: true }] },
    requested_by: "AG-04", workflow_id: "WF-2026-0002", trace_id: "trc-ch13-0001",
    lines: [{ id: 1, pr_id: "PR-2026-0087", item_id: "ALU-6063-BILLET", item_text: "Aluminium billet 6063-T6", spec: "mill test certificate required", shortage_qty: "68", qty: "100", uom: "kg", need_by: "2026-12-18", ...a(T0, "AG-04") }],
    rfqs: [{ id: "RFQ-2026-0121", status: "open", version: 2 }], workflow: workflows[1], ...a(T0, "AG-04"),
  },
];

function sq(
  id: string, sup: string, name: string, src: string, unit: string, freight: string, tax: string, total: string, lead: number, terms: string, credit: number | null,
  valid: string, spec: string, landed: string, msg: string | null, fs: Record<string, string>,
): SupplierQuotation {
  return {
    id, rfq_id: "RFQ-2026-0121", supplier_id: sup, supplier_name: name, status: "accepted_for_comparison", source_type: src, source_message_id: msg, source_artifact_id: null,
    item_id: "ALU-6063-BILLET", qty: "100", uom: "kg", unit_price: unit, currency: "INR", freight, other_charges: "0", tax_amount: tax, tax_pct: "18", total, lead_time_days: lead,
    payment_terms: terms, credit_days: credit, advance_pct: credit == null ? "50" : null, valid_until: valid, spec_match: spec,
    spec_deviation: spec === "partial" ? "Supply without mill test certificate" : null, landed_unit_cost: landed,
    // Copied server values (goods = unit price × 100 kg); the browser does not compute them.
    landed_components: { formula: "(goods + freight + other charges) / qty, GST excluded (recoverable)", goods: { "279.00": "27900.00", "265.00": "26500.00", "272.00": "27200.00" }[unit], freight, other_charges: "0", gst_excluded_recoverable: tax },
    field_sources: fs, missing_fields: [], conflicts: [], confidence: "0.92", reviewed_by: null, ...a("2026-12-08T10:00:00Z", "AG-04"),
  };
}
export const supplierQuotes: SupplierQuotation[] = [
  sq("SQ-2026-0301", "SUP-011", "Nilgiri Alloys Pvt Ltd", "pdf", "279.00", "1500", "5292", "34692", 7, "30 days credit", 30, "2026-12-23", "yes", "294.00", null, { unit_price: "SQ-Nilgiri.pdf p1 line 4" }),
  sq("SQ-2026-0302", "SUP-044", "Konkan Non-Ferrous", "email", "265.00", "2000", "5130", "33630", 5, "50% advance, balance before dispatch", null, "2026-12-15", "yes", "285.00", "MSG-2026-0007", { unit_price: "email body line 7" }),
  sq("SQ-2026-0303", "SUP-019", "Palar Metals LLP", "xlsx", "272.00", "3200", "5472", "35872", 12, "45 days credit", 45, "2027-01-08", "partial", "304.00", null, { unit_price: "Quote!B7" }),
];

const rfqSupplier = (id: number, sup: string, name: string, approved: boolean, exc: string | null) => ({
  id, rfq_id: "RFQ-2026-0121", supplier_id: sup, supplier_name: name, approved, status: "responded", email_subject: "RFQ RFQ-2026-0121 - Aluminium billet 6063-T6 - 100 kg",
  email_body: `Dear ${name},\n\nPlease quote for 100 kg Aluminium billet 6063-T6 (mill test certificate required), delivery P1 by 18-Dec-2026.\nReply by 09-Dec-2026.\n\nPurchase team`,
  thread_id: null, sent_message_id: null, sent_at: "2026-12-02T05:00:00Z", reminders_sent: 0, exception_reason: exc, ...a(T0, "AG-04"),
});
export const rfqs: Rfq[] = [
  {
    id: "RFQ-2026-0121", pr_id: "PR-2026-0087", version: 2, status: "open", item_id: "ALU-6063-BILLET", qty: "100", uom: "kg", need_by: "2026-12-18", due_date: "2026-12-09",
    delivery_place: "Plant P1", spec: "Aluminium billet 6063-T6, mill test certificate required", content_hash: "4b8e2d1f9c7a5e3b1d0f8a6c4e2b9d7f5a3c1e8b6d4f2a0c9e7b5d3f1a8c6e4b",
    approval_id: "APR-2026-0302", comparison_id: "CMP-2026-0061",
    suppliers: [
      rfqSupplier(1, "SUP-011", "Nilgiri Alloys Pvt Ltd", true, null),
      rfqSupplier(2, "SUP-019", "Palar Metals LLP", true, null),
      rfqSupplier(3, "SUP-044", "Konkan Non-Ferrous", false, "price discovery; supplier under qualification"),
    ],
    quotations: supplierQuotes.map((q) => ({ id: q.id, supplier_id: q.supplier_id, status: q.status, source_type: q.source_type })),
    ...a(T0, "AG-04"),
  } as unknown as Rfq,
];

// S-3 fixture: a sent RFQ whose only supplier has not replied yet (its reminder SFU-2026-0001 is drafted).
rfqs.push({
  ...rfqs[0], id: "RFQ-2026-0124", version: 1, status: "sent", item_id: "ALU-6061-BILLET", qty: "60", spec: "Aluminium billet 6061-T6", approval_id: "APR-2026-0305", comparison_id: null,
  suppliers: [{ ...rfqSupplier(4, "SUP-011", "Nilgiri Alloys Pvt Ltd", true, null), rfq_id: "RFQ-2026-0124", status: "sent", email_subject: "RFQ RFQ-2026-0124 - Aluminium billet 6061 - 60 kg" }],
  quotations: [],
} as unknown as Rfq);

function cmpRow(n: number, q: SupplierQuotation, rank: number, score: string, eligible: boolean, rec: boolean, otd: string | null, inc: number, eta: string, late: number) {
  return {
    id: n, comparison_id: "CMP-2026-0061", supplier_quotation_id: q.id, supplier_id: q.supplier_id, eligible, ineligible_reason: eligible ? null : "Supplier not approved for ALU-6063-BILLET (PR-BR-06)",
    scores: { criteria: {} }, total_score: score, rank, recommended: rec,
    risk_flags: eligible ? (q.spec_match === "partial" ? ["no_mtc"] : []) : ["unapproved_supplier", "advance_payment"],
    columns: {
      supplier: q.supplier_name ?? undefined, approved: eligible, unit_price: q.unit_price, landed_cost: q.landed_unit_cost, qty: "100", uom: "kg", lead_time_days: q.lead_time_days,
      eta, vs_need_by: late > 0 ? "late" : "on_time", late_days: late, payment_terms: q.payment_terms, validity: q.valid_until, spec_match: q.spec_match, otd_pct: otd,
      incidents_12m: inc, freight: q.freight, other_charges: "0", total: q.total,
    },
    ...a("2026-12-10T04:30:00Z", "AG-04"),
  };
}
export const comparisons: Comparison[] = [
  {
    id: "CMP-2026-0061", rfq_id: "RFQ-2026-0121", status: "recommended", weights: { landed_cost: 0.5, delivery: 0.2, otd: 0.15, quality: 0.1, terms: 0.05 },
    recommended_supplier_id: "SUP-011",
    recommendation_reasons: ["Highest weighted score among approved suppliers (93.81)", "Meets need-by 18-Dec with a 7-day lead time", "OTD 93.94 % over 33 deliveries"],
    selected_supplier_id: null, selected_quotation_id: null, selection_reason: null, selection_approval_id: null,
    content_hash: "c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2", as_of: "2026-12-10T04:30:00Z",
    rfq: rfqs[0], pr: { id: "PR-2026-0087", demand_status: "provisional", demand_ref: "ENQ-2026-000418" },
    rows: [
      cmpRow(1, supplierQuotes[0], 1, "93.81", true, true, "93.94", 1, "2026-12-17", 0),
      cmpRow(2, supplierQuotes[1], 2, "80.00", false, false, null, 0, "2026-12-15", 0),
      cmpRow(3, supplierQuotes[2], 3, "63.73", true, false, "81.00", 3, "2026-12-22", 4),
    ],
    no_response: [],
    ...a("2026-12-10T04:30:00Z", "AG-04"),
  } as unknown as Comparison,
];

export const purchaseOrders: PurchaseOrder[] = [];

const quotePackage = {
  "1_request": { action: "AP-QUO-SEND", requested_by: "AG-02", for: "USR-SE-03", summary: "Send QUO-2026-0142 v1 to Kaveri Motion Systems" },
  "2_artifact": { type: "quotation", id: "QUO-2026-0142", version: 1, pdf_artifact_id: "ART-2026-0001" },
  "3_amounts": { subtotal: "264000.00", gst: "47520.00", grand_total: "311520.00", cost_total: "205950.00", margin_pct: "21.99", min_margin_pct: "18.00" },
  "4_policy_checks": [
    { code: "MARGIN_OK", detail: "21.99 % is at or above the 18 % minimum" },
    { code: "BAND_B2", detail: "Grand total ₹3,11,520 is in band B2 (sales head)" },
  ],
  "5_evidence": [{ kind: "email", ref: "MSG-2026-0001" }, { kind: "availability", ref: "TSK-2026-0003", data_mode: "simulated" }],
  "6_gaps_and_risks": { gaps: [], partial: false, material_risk: [{ item_id: "ALU-6063-BILLET", shortage_qty: "68", need_by: "2026-12-18" }] },
  "7_alternatives": "Partial supply of 300 pcs from stock",
  "8_history": [],
  "9_effect_of_approval": "QUO-2026-0142 v1 is emailed to priya.raman@kaverimotion.example on the enquiry thread; T+3 and T+7 follow-ups are drafted.",
  "10_audit": { trace_id: "trc-ch13-0001" },
};

export const approvals: ApprovalDetail[] = [
  {
    id: "APR-2026-0301", action: "AP-QUO-SEND", status: "pending", band: "B2", amount: "311520.00", currency: "INR", artifact_type: "quotation", artifact_id: "QUO-2026-0142",
    artifact_version: 1, artifact_hash: quotations[0].content_hash!, required_roles: [["sales_head"]], stage: 1, requested_by: "AG-02", requested_for_user: "USR-SE-03",
    decisions: [], expires_at: "2026-12-11T12:30:00Z", decided_at: null, execution_status: null, workflow_id: "WF-2026-0001", related: { enquiry_id: "ENQ-2026-000418" },
    trace_id: "trc-ch13-0001", snapshot_id: 1, actionable: false, current_stage_roles: ["sales_head"], package: quotePackage, current_artifact_hash: quotations[0].content_hash!,
    artifact_changed: false, sla_due_at: "2026-12-01T08:31:45Z", sla_breached_at: "2026-12-01T08:35:00Z", ...a("2026-12-01T04:31:45Z"),
  },
  {
    id: "APR-2026-0302", action: "AP-RFQ-SEND", status: "approved", band: "B1", amount: null, currency: "INR", artifact_type: "rfq", artifact_id: "RFQ-2026-0121", artifact_version: 2,
    artifact_hash: rfqs[0].content_hash!, required_roles: [["purchase_manager"]], stage: 1, requested_by: "USR-PE-01", requested_for_user: "USR-PE-01",
    decisions: [{ at: "2026-12-02T04:55:00Z", by: "USR-PM-01", decision: "approve", stage: 1, reason: null }], expires_at: null, decided_at: "2026-12-02T04:55:00Z",
    execution_status: "completed", workflow_id: "WF-2026-0002", related: { pr_id: "PR-2026-0087" }, trace_id: "trc-ch13-0001", snapshot_id: 2, actionable: false, current_stage_roles: [],
    package: { "1_request": { action: "AP-RFQ-SEND" }, "9_effect_of_approval": "RFQ emails are sent to SUP-011, SUP-019 and SUP-044." },
    current_artifact_hash: rfqs[0].content_hash!, artifact_changed: false, ...a("2026-12-02T04:40:00Z", "USR-PE-01"),
  },
];
/** Mirror of agent-backend sla.approval_view (WF-01 §2.4, 4 h approval SLA on elapsed time: no working-hours calendar). */
export function slaFor(x: Approval): SlaClock | null {
  if (!x.sla_due_at) return null;
  const t = Date.now();
  const due = Date.parse(x.sla_due_at);
  const closed = x.status === "pending" ? null : Date.parse(x.decided_at ?? x.updated_at);
  const state: SlaClock["state"] = x.status === "pending" ? (due < t ? "overdue" : "open")
    : ["approved", "rejected", "changes_requested"].includes(x.status) ? (x.sla_breached_at || (closed ?? t) > due ? "missed" : "met") : "stopped";
  const end = closed ?? t;
  return { segment: "approval", state, due_at: x.sla_due_at, breached_at: x.sla_breached_at ?? null, basis: "elapsed",
    age_s: Math.floor((end - Date.parse(x.created_at)) / 1000), overdue_s: Math.max(0, Math.floor((end - due) / 1000)) };
}
export function listApproval(x: ApprovalDetail): Approval {
  const { package: _p, current_artifact_hash: _c, artifact_changed: _a, ...rest } = x;
  void _p; void _c; void _a;
  return rest;
}

const TASKS: [string, string, string][] = [
  ["TSK-2026-0001", "AG-02", "SA.CLASSIFY"], ["TSK-2026-0002", "AG-02", "SA.EXTRACT"], ["TSK-2026-0003", "AG-03", "INV.AVAILABILITY"], ["TSK-2026-0004", "AG-05", "PLN.LEADTIME"],
  ["TSK-2026-0005", "AG-08", "FIN.COST"], ["TSK-2026-0006", "AG-03", "INV.SUPPLY"], ["TSK-2026-0007", "AG-02", "SA.DRAFT_QUOTE"], ["TSK-2026-0008", "AG-04", "PRC.PR_VALIDATE"],
  ["TSK-2026-0009", "AG-04", "PRC.RFQ_DRAFT"], ["TSK-2026-0010", "AG-04", "PRC.QUOTE_PARSE"], ["TSK-2026-0011", "AG-04", "PRC.COMPARE"],
];
export const tasks: Task[] = TASKS.map(([id, agent, cap], i) => {
  const at = new Date(Date.parse(T0) + i * 60000).toISOString();
  return {
    id, agent_id: agent, capability: cap, status: "completed", priority: 50, error: null, attempts: 1, max_attempts: 3, not_before: null, lease_owner: null, lease_expires_at: null,
    timeout_s: 60, deadline_at: null, idempotency_key: null, workflow_id: agent === "AG-04" ? "WF-2026-0002" : "WF-2026-0001", workflow_step: null, parent_task_id: null,
    requested_by: "workflow", trace_id: "trc-ch13-0001", started_at: at, finished_at: new Date(Date.parse(at) + 2400).toISOString(), input: {},
    result: { status: "completed", summary: `${cap} completed`, data_mode: agent === "AG-02" || agent === "AG-04" ? "live" : "simulated" }, ...a(at, agent),
  };
});

export const events: EventRecord[] = [
  { id: "EVT-0001", event_type: "enquiry.received", occurred_at: T0, producer: "AG-02", workflow_id: "WF-2026-0001", trace_id: "trc-ch13-0001", severity: "info", entity_type: "enquiry", entity_id: "ENQ-2026-000418", entity_version: 1, data_mode: "live", data: { customer_id: "CUST-0042" }, dispatched: true, dead_letter: false, last_error: null },
  { id: "EVT-0002", event_type: "shortage.raised", occurred_at: "2026-12-01T04:31:15Z", producer: "AG-03", workflow_id: "WF-2026-0001", trace_id: "trc-ch13-0001", severity: "warning", entity_type: "shortage", entity_id: "SHT-2026-0001", entity_version: 1, data_mode: "simulated", data: { shortage_qty: "68", uom: "kg" }, dispatched: true, dead_letter: false, last_error: null },
];

export const notifications: Notification[] = [
  { id: 1, user_id: null, role: "sales_head", kind: "approval_request", title: "QUO-2026-0142 waits for your approval (B2)", body: "₹3,11,520 for Kaveri Motion Systems", link: "/approvals/APR-2026-0301", dedupe_key: null, read: false, created_at: "2026-12-01T04:31:46Z" },
  { id: 2, user_id: null, role: "purchase_manager", kind: "comparison_ready", title: "CMP-2026-0061 recommends SUP-011", body: "Demand is still provisional", link: "/procurement/comparisons/CMP-2026-0061", dedupe_key: null, read: false, created_at: "2026-12-10T04:30:05Z" },
  { id: 3, user_id: null, role: "purchase_exec", kind: "comparison_ready", title: "CMP-2026-0061 is ready for selection", body: null, link: "/procurement/comparisons/CMP-2026-0061", dedupe_key: null, read: false, created_at: "2026-12-10T04:30:05Z" },
];

const AUDIT: [string, string, string, string, string][] = [
  ["AG-02", "agent", "enquiry.created", "enquiry", "ENQ-2026-000418"],
  ["AG-02", "agent", "quotation.drafted", "quotation", "QUO-2026-0142"],
  ["AG-02", "agent", "approval.requested", "approval", "APR-2026-0301"],
  ["AG-04", "agent", "pr.created", "purchase_requisition", "PR-2026-0087"],
  ["USR-PE-01", "user", "rfq.supplier_added", "rfq", "RFQ-2026-0121"],
  ["USR-PM-01", "user", "approval.decided", "approval", "APR-2026-0302"],
  ["AG-04", "agent", "comparison.built", "comparison", "CMP-2026-0061"],
];
export const audit: AuditEntry[] = AUDIT.map(([actor, type, action, et, eid], i) => ({
  id: i + 1, ts: new Date(Date.parse(T0) + i * 3600000).toISOString(), actor, actor_type: type, action, entity_type: et, entity_id: eid, details: {}, trace_id: "trc-ch13-0001",
  ip: null, prev_hash: i ? `mock-hash-${i}` : "0".repeat(64), hash: `mock-hash-${i + 1}`,
}));

// Mirror of agent-backend app/platform/policies.py DEFAULTS (demo values). Versions live in ./policies.ts.
export const policies: Policies = {
  approval_bands: { description: "AS-03 demo bands in INR (grand total incl. GST)", value: { B1_max: "25000", B2_max: "1000000" } },
  approval_matrix: {
    description: "P-04 §5.1 roles per band; inner list = any of these roles; outer list = sequential stages; requester_may_approve (P-04 §5.2) only where set to true",
    value: {
      "AP-QUO-SEND": { B1: [["sales_exec", "sales_head"]], B2: [["sales_head"]], B3: [["management"]] },
      "AP-DISC": { B1: [["sales_head"]], B2: [["sales_head"]], B3: [["management"]] },
      "AP-DEL-COMMIT": { B1: [["sales_head"]], B2: [["sales_head"]], B3: [["management"]] },
      "AP-RFQ-SEND": { B1: [["purchase_exec", "purchase_manager"]], B2: [["purchase_manager"]], B3: [["purchase_manager"]] },
      "AP-SUP-SELECT": { B1: [["purchase_manager"]], B2: [["purchase_manager"]], B3: [["purchase_manager"], ["finance"]] },
      "AP-PO-ISSUE": { B1: [["purchase_exec", "purchase_manager"]], B2: [["purchase_manager"]], B3: [["purchase_manager"], ["finance"]] },
    },
  },
  communication_approvals: {
    description: "Approval of outbound communications (S-2, S-3, ADR-017). Not tied to amount bands; an automatic send would need a written L4 row here (P-04 §3)",
    value: { "AP-FUP-SEND": { roles: [["sales_head"]], requester_may_approve: true }, "AP-SUP-FUP-SEND": { roles: [["purchase_exec", "purchase_manager"]], requester_may_approve: false } },
  },
  approval_expiry_days: { description: "Approval expiry (shorter of this and quote validity)", value: { days: 7 } },
  quotation: {
    description: "SA-BR-03 validity (AS-04), margin policy floor. Follow-up sends always need AP-FUP-SEND (S-2)",
    value: { validity_days: 15, min_margin_pct: "18", gst_pct: "18", payment_terms: "30 days from invoice", delivery_terms: "DAP customer site", followup_offsets_bd: [3, 7], followups_need_approval: true },
  },
  procurement: {
    description: "OQ-10 RFQ approval always; OQ-12 PO only after order.confirmed; PR-BR-09 tolerance",
    value: { rfq_send_requires_approval: true, rfq_response_days: 3, price_stale_days: 60, footing_tolerance_inr: "1", otd_alert_pct: "85", auto_include_unapproved: false, po_requires_confirmed_demand: true },
  },
  scoring_weights: { description: "AS-06 weighted model; must sum to 100 and price < 100 (PR-BR-02)", value: { price: 30, delivery: 20, quality: 20, spec: 15, reliability: 10, payment: 5 } },
  send_window: { description: "OQ-17 customer/supplier send window (IST); enforcement off in demo", value: { enforce: false, days: "Mon-Sat", start: 9, end: 19 } },
  sla: {
    description: "WF-01 §2.4 SLA defaults; working-hours calendar not documented (A-S2-SLA-1), so business-hour SLAs run on elapsed time until one is set",
    value: {
      segments: {
        enquiry_structured: { minutes: 15, business_hours: false }, quote_pack: { minutes: 240, business_hours: true },
        approval: { minutes: 240, business_hours: true }, send_after_approval: { minutes: 15, business_hours: false },
      },
      approval_actions: ["AP-QUO-SEND", "AP-DISC", "AP-DEL-COMMIT"], business_calendar: null, supervisor_roles: { "AG-02": "sales_head", "AG-04": "purchase_manager" },
    },
  },
  llm_budget: { description: "Daily LLM spend cap", value: { daily_inr: "2000" } },
  fault_injection: { description: "DEV ONLY: simulate adapter failures; ignored in production", value: { mail_send_fail: 0, peer_unavailable: [] } },
};

const SKILLS: [string, string, string, string[]][] = [
  ["SKL-SA-02", "Enquiry extraction", "extraction", ["AG-02"]],
  ["SKL-SA-04", "Quotation drafting", "generation", ["AG-02"]],
  ["SKL-PR-04", "Supplier quote parsing", "extraction", ["AG-04"]],
  ["SKL-PR-08", "Delay pack", "generation", ["AG-04"]],
  ["SKL-PL-01", "Untrusted content guardrail", "guardrail", ["AG-02", "AG-04"]],
];
export const skills: SkillSummary[] = SKILLS.map(([id, name, kind, agents]) => ({
  id, name, version: "1.2.0", kind, description: `${name} for ${agents.join(", ")}`, agents, requirement_ids: [], owner: "platform", required: kind === "guardrail",
  capabilities: [], purposes: [], always_include_for: [], includes: [], allowed_tools: [], model_tier: "standard", approval_actions: [], enabled: true, disabled_reason: null,
  executions: 3, errors: 0, last_execution_at: "2026-12-10T04:30:00Z", has_eval: true,
}));

export const state = { emergencyStop: false, paused: new Set<string>(), seq: 900 };
