// Query-key factory. Keys start with a domain so an SSE event or a mutation can invalidate a whole domain at once.
// Each key carries the URL it is fetched from (see api/queries.ts), keeping the key <-> endpoint mapping in one place.

type Params = Record<string, string | number | boolean | null | undefined>;

export const queryKeys = {
  session: ["session"] as const,
  systemInfo: ["platform", "system-info"] as const,
  users: ["platform", "users"] as const,
  items: ["master", "items"] as const,

  sales: {
    all: ["sales"] as const,
    enquiries: (p: Params = {}) => ["sales", "enquiries", p] as const,
    enquiry: (id: string) => ["sales", "enquiry", id] as const,
    quotations: (p: Params = {}) => ["sales", "quotations", p] as const,
    quotation: (id: string) => ["sales", "quotation", id] as const,
    customers: (p: Params = {}) => ["sales", "customers", p] as const,
    customer: (id: string) => ["sales", "customer", id] as const,
    opportunities: ["sales", "opportunities"] as const,
    followups: ["sales", "followups"] as const,
    followup: (id: string) => ["sales", "followups", id] as const,
    followupAuth: (id: string) => ["sales", "followups", id, "authorisation"] as const,
    report: (kind: string) => ["sales", "report", kind] as const,
  },

  procurement: {
    all: ["procurement"] as const,
    shortages: ["procurement", "shortages"] as const,
    requisitions: (p: Params = {}) => ["procurement", "requisitions", p] as const,
    requisition: (id: string) => ["procurement", "requisition", id] as const,
    suppliers: (p: Params = {}) => ["procurement", "suppliers", p] as const,
    supplier: (id: string) => ["procurement", "supplier", id] as const,
    rfqs: ["procurement", "rfqs"] as const,
    rfq: (id: string) => ["procurement", "rfq", id] as const,
    supplierQuotes: (p: Params = {}) => ["procurement", "supplier-quotations", p] as const,
    supplierQuote: (id: string) => ["procurement", "supplier-quotation", id] as const,
    comparison: (id: string) => ["procurement", "comparison", id] as const,
    purchaseOrders: ["procurement", "purchase-orders"] as const,
    purchaseOrder: (id: string) => ["procurement", "purchase-order", id] as const,
    delays: ["procurement", "delays"] as const,
    delay: (id: string) => ["procurement", "delay", id] as const,
    supplierFollowups: (p: Params = {}) => ["procurement", "supplier-followups", p] as const,
    supplierFollowup: (id: string) => ["procurement", "supplier-followup", id] as const,
    supplierFollowupAuth: (id: string) => ["procurement", "supplier-followup", id, "authorisation"] as const,
    items: ["procurement", "items"] as const,
    report: (kind: string) => ["procurement", "report", kind] as const,
  },

  approvals: {
    all: ["approvals"] as const,
    list: (p: Params = {}) => ["approvals", "list", p] as const,
    detail: (id: string) => ["approvals", "detail", id] as const,
  },

  platform: {
    all: ["platform"] as const,
    agents: ["platform", "agents"] as const,
    metrics: ["platform", "metrics"] as const,
    tasks: (p: Params = {}) => ["platform", "tasks", p] as const,
    task: (id: string) => ["platform", "task", id] as const,
    workflows: (p: Params = {}) => ["platform", "workflows", p] as const,
    workflow: (id: string) => ["platform", "workflow", id] as const,
    trace: (id: string) => ["platform", "trace", id] as const,
    events: (p: Params = {}) => ["platform", "events", p] as const,
    policies: ["platform", "policies"] as const,
    outlook: ["platform", "mail-connection", "outlook"] as const,
    audit: (p: Params = {}) => ["platform", "audit", p] as const,
    auditVerify: ["platform", "audit-verify"] as const,
    history: (entityId: string) => ["platform", "history", entityId] as const,
    notifications: ["platform", "notifications"] as const,
    mail: (p: Params = {}) => ["platform", "mail", p] as const,
    message: (id: string) => ["platform", "message", id] as const,
    thread: (id: string) => ["platform", "thread", id] as const,
    skills: ["platform", "skills"] as const,
    skill: (id: string) => ["platform", "skill", id] as const,
    skillExecutions: (p: Params = {}) => ["platform", "skill-executions", p] as const,
  },
};
