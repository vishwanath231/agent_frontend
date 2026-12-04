// Fixture Daily Activity Summaries (P-02 §10, JOB-08 at 19:00 IST) for the Chapter 13 day. Shapes mirror
// agent-backend app/platform/daily_summary.py; the backend's tests/test_daily_summary.py is the authority for the figures.
import type { DailySummary } from "@/api/types";

const AS_OF = "2026-12-07T19:00:00+05:30";
const P1P2 =
  "no P1-P4 class is recorded on tasks or events (P-01 §5.2 defines the classes by use only), so no alert is labelled P1/P2; open SLA breaches and high-severity events are listed separately";
const SHA = "6f1c3a0b9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f1e0d9c8b7a6f5e4d3c2b";

export const dailySummaries: DailySummary[] = [
  {
    id: "ART-2026-0901", agent_id: "AG-02", sha256: SHA, date: "2026-12-07", as_of: AS_OF, timezone: "Asia/Kolkata",
    completed_tasks: { count: 5, key_ids: ["ENQ-2026-000418", "QUO-2026-0418"], task_ids: ["TSK-2026-0101", "TSK-2026-0102", "TSK-2026-0103", "TSK-2026-0104", "TSK-2026-0105"] },
    pending_tasks: { count: 0, oldest: null, sla_risk: { overdue_count: 1, overdue: [{ type: "approval", id: "APR-2026-0301", due_at: "2026-12-07T13:30:00+05:30" }], running_with_deadline: 0, next_due_at: null } },
    failed_tasks: { count: 0, reasons: [] },
    critical_alerts: {
      p1_p2: { count: null, items: [], unavailable: P1P2 },
      open_sla_breaches: { count: 1, items: [{ type: "approval", id: "APR-2026-0301", due_at: "2026-12-07T13:30:00+05:30" }] },
      high_severity_events: { count: 0, items: [] },
    },
    recommendations: { count: 1, items: [{ type: "approval", id: "APR-2026-0301", action: "AP-QUO-SEND", artifact: "QUO-2026-0418", since: "2026-12-07T09:30:00+05:30" }] },
    performance: {
      enquiry_extraction_p95_min: { value: 0.4, target: "p95 < 15 min", source: "AG-02 §13", sample: 1 },
      quote_pack_p95_min: { value: 1.2, target: "p95 < 4 business hours", source: "AG-02 §13", sample: 1, basis: "elapsed minutes excluding pauses (A-S2-SLA-1)" },
      unapproved_external_sends: { value: 0, target: "0", source: "AG-02 §13" },
      followup_drafts_on_time_pct: { value: null, target: ">= 90%", source: "AG-02 §13", sample: 0 },
      quote_field_error_pct: { value: null, target: "< 2% on price/qty", source: "AG-02 §13", unavailable: "needs a golden set comparison (skill_eval), not daily runtime data" },
    },
  },
  {
    id: "ART-2026-0902", agent_id: "AG-04", sha256: SHA, date: "2026-12-07", as_of: AS_OF, timezone: "Asia/Kolkata",
    completed_tasks: { count: 3, key_ids: ["RFQ-2026-0207"], task_ids: ["TSK-2026-0201", "TSK-2026-0202", "TSK-2026-0203"] },
    pending_tasks: { count: 0, oldest: null, sla_risk: { overdue_count: 0, overdue: [], running_with_deadline: 0, next_due_at: null } },
    failed_tasks: { count: 1, reasons: [{ code: "PARSE_FAILED", count: 1, task_ids: ["TSK-2026-0204"] }] },
    critical_alerts: {
      p1_p2: { count: null, items: [], unavailable: P1P2 },
      open_sla_breaches: { count: 0, items: [] },
      high_severity_events: { count: 1, items: [{ kind: "procurement.parse_failed", id: "EVT-2026-0204", entity: "supplier_quotation:SQ-2026-0090", at: "2026-12-07T15:40:00+05:30", severity: "high" }] },
    },
    recommendations: { count: 0, items: [] },
    performance: {
      rfq_ageing: { value: 2, target: "visible daily", source: "AG-04 §12", oldest_days: 1 },
      unapproved_po_sends: { value: 0, target: "0", source: "AG-04 §12" },
      extraction_accuracy_pct: { value: null, target: ">= 95% on golden quotes", source: "AG-04 §12", unavailable: "needs a golden set comparison (skill_eval), not daily runtime data" },
      comparison_without_dropped_quotes_pct: { value: null, target: "100%", source: "AG-04 §12", unavailable: "not tracked per comparison by the platform yet" },
    },
  },
];
