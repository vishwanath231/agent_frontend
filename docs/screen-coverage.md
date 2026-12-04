# Screen coverage matrix

Screen IDs are from the implementation document (Ch 7 screen catalogue, Ch 12 API contracts, Ch 17 UI rules). Each row
lists the route, the main APIs, the governed actions, and how it is tested.

**Test columns.** *Unit* means a Vitest/RTL test (`src/**/*.test.tsx`). *E2E* means `e2e/chapter13.mock.spec.ts`. *axe*
means `e2e/a11y.spec.ts` (WCAG 2.1 A/AA, run on the screen in mock mode). *Shot* means a screenshot in
`docs/screenshots/` at 1280/1440/1920.

## Sales & CRM (AG-02)

| ID | Screen | Route | Main APIs | Governed actions / rules shown | Unit | E2E | axe | Shot |
|---|---|---|---|---|---|---|---|---|
| UI-SA-01 | Sales overview | `/sales` | enquiries, quotations, approvals, followups | KPI cards link to filtered lists; nothing is computed client-side beyond counts of returned rows | | | ✓ | ✓ |
| UI-SA-02 | Customer enquiries (inbox) | `/sales/enquiries` | `GET /sales/enquiries` | Status filters; classification confidence < 0.7 highlighted | | | ✓ | |
| UI-SA-03 | Enquiry 360 / quote pack | `/sales/enquiries/:id`, `/sales/rfqs` | enquiry detail, quote-pack, mail thread | Extracted fields with evidence, gaps and conflicts; Simulated badge on peer data (AG-03/05/08); untrusted email as text | | ✓ | ✓ | ✓ |
| UI-SA-04 | Customers / customer 360 | `/sales/customers[/:id]` | customers | Read-only master data | | | ✓ | |
| UI-SA-05 | Opportunities | `/sales/opportunities` | opportunities, stage | Stage change sends `If-Match`; won needs customer PO ref | | | ✓ | |
| UI-SA-06 | Quotations / builder | `/sales/quotations[/:id]` | quotations, PATCH, submit, retry-send, pdf | Edits supersede a pending approval; totals and margin from API; cost hidden by role; PDF preview of the exact version | | | ✓ | ✓ |
| UI-SA-07 | Inventory availability | `/sales/inventory` | availability on enquiry lines | Simulated (AG-03 stub) badge | | | ✓ | |
| UI-SA-08 | Communications | `/sales/communications` | followups, quotations | Drafts only; sending goes through the backend execution service | | | ✓ | |
| UI-SA-09 | Activity | `/sales/activity` | audit history, tasks | Read-only | | | ✓ | |
| UI-SA-10 | Reports | `/sales/reports` | report endpoints | CSV export of what the API returned | | | ✓ | |

## Procurement & Supplier (AG-04)

| ID | Screen | Route | Main APIs | Governed actions / rules shown | Unit | E2E | axe | Shot |
|---|---|---|---|---|---|---|---|---|
| UI-PR-01 | Procurement overview | `/procurement` | shortages, PRs, RFQs, POs, delays | KPI links | | | ✓ | ✓ |
| UI-PR-02 | Material shortages | `/procurement/shortages` | shortages | Provisional vs confirmed demand (OQ-12) | | | ✓ | |
| UI-PR-03 | Purchase requisitions | `/procurement/requisitions[/:id]` | requisitions | Sizing calculation (MOQ, lot) shown from the API | | | ✓ | |
| UI-PR-04 | Supplier directory | `/procurement/suppliers` | suppliers, by item | Approved / not approved | | | ✓ | |
| UI-PR-05 | Supplier 360 / scorecard | `/procurement/suppliers/:id` | supplier detail | OTD with its basis; documents; mail | | | | |
| UI-PR-06 | RFQ management | `/procurement/rfqs[/:id]` | rfqs, suppliers, submit-send, close, retry | Unapproved supplier needs an exception reason (PR-BR-06); send only through AP-RFQ-SEND | | | ✓ | ✓ |
| UI-PR-07 | Supplier quotation review | `/procurement/quotations[/:id]` | supplier-quotations, PATCH review | Source vs extracted with field sources; confidence < 0.7; review note required; parse failures and supersession shown | | ✓ | ✓ | ✓ |
| UI-PR-08 | Quotation comparison | `/procurement/comparisons[/:id]` | comparison, recompute | Scores and landed cost exactly as the API returns them; recommendation is a suggestion; recompute blocked while frozen | | ✓ | ✓ | ✓ |
| UI-PR-09 | Recommendation & selection | `/procurement/selection[/:id]` | selection | Reason required; exception reason for a non-eligible supplier (B3); DEMAND_PROVISIONAL / QUOTE_NOT_ACCEPTED explained; raises AP-SUP-SELECT | ✓ | ✓ | ✓ | ✓ |
| UI-PR-10 | Purchase orders | `/procurement/purchase-orders[/:id]` | POs, pdf, confirmation, grn, retry-send | Read-only lines (no PO edit endpoint); GRN simulated; late ETA starts WF-04 | | | ✓ | |
| UI-PR-11 | PO approval panel | inside `/platform/approvals/:id` (AP-PO-ISSUE) | PO detail | Live PO vs approved hash | | | | |
| UI-PR-12 | PO tracking & delays | `/procurement/tracking`, `/procurement/delays/:id` | POs, delays | Delay pack; supplier follow-up is a draft (no send endpoint) | | | ✓ | |
| UI-PR-13 | Supplier communications | `/procurement/communications` | purchase mailbox threads | Untrusted text | | | ✓ | |
| UI-PR-14 | Execution history | `/procurement/executions` | tasks, workflows (AG-04) | Read-only | | | ✓ | |

## Platform

| ID | Screen | Route | Main APIs | Governed actions / rules shown | Unit | E2E | axe | Shot |
|---|---|---|---|---|---|---|---|---|
| UI-PL-01 | Sign in & role landing | `/login` | auth/login, auth/me | Each role lands on its start page; demo identities only in dev/demo builds | | ✓ | ✓ | ✓ |
| UI-PL-02 | Approval inbox | `/platform/approvals` | approvals, delegate | Waiting for me / pending / decided; SLA and expiry | | | ✓ | |
| UI-PL-03 | Approval detail & decision | `/platform/approvals/:id` | approval, decision | Ten-section package; hash check; decide only when `actionable`; stale or unverifiable artifact blocks deciding; comment required to reject or request changes; artifact hash sent with the decision | ✓ | ✓ | ✓ | ✓ |
| UI-PL-04 | Agent monitor | `/platform/agents` (+ task, workflow, trace) | agents, tasks, workflows, events, jobs, metrics, daily-summaries (Stage 2: Daily summaries tab, P-02 §10) | Pause/resume needs a reason; Run-now only in dev/test/demo with agents.control | | | ✓ | ✓ |
| PROPOSED | Operations & cost (not in the spec) | `/platform/operations` | `GET /usage/summary`, `GET /usage/runs` (agent-backend `app/api/usage.py`) | Every amount, share and count comes from the API (INR estimates); chart has a legend, tooltips and a table view; run log server-paged; rows open the trace | ✓ | | ✓ | ✓ |
| UI-PL-05 | Audit log | `/platform/audit` | audit, audit/verify | Chain verification by the server; CSV export | | ✓ | ✓ | |
| UI-PL-06 | Admin & policies | `/platform/admin` (+ skill detail) | system, policies, skills, users, emergency-stop | Emergency stop needs a reason; required skills locked; policy change confirmed | | | ✓ | ✓ |
| PROPOSED | Mail connection (Admin → Mail, not in the spec) | `/platform/admin?tab=mail` | `GET /mail/connections/outlook`, `POST …/connect`, `…/sync`, `…/disconnect` (agent-backend `app/api/mail_connections.py`) | Outlook state from the API; errors as text; sending shown, never switched on here; connect follows only a same-site or https URL | ✓ | | ✓ | |
| UI-PL-07 | Notifications | `/platform/notifications` | notifications, SSE | Mark read; deep links | | | ✓ | |
| UI-PL-08 | Mail simulator | `/platform/mail-simulator` | mail/inbound (dev only), outbox | Chapter 13 fixtures; injection fixture shown and delivered as text | | ✓ | ✓ | ✓ |

## Cross-cutting tests

| Rule | Where it is tested |
|---|---|
| Untrusted content is rendered as text (no HTML, no script) | `src/components/shared/shared.test.tsx`; ESLint bans `dangerouslySetInnerHTML` |
| Confidence below 0.7 is flagged; missing confidence is "Unknown" | `shared.test.tsx` |
| INR with Indian grouping; IST dates | `src/utils/format.test.ts` |
| CSRF on mutations, `If-Match`, `Idempotency-Key`, same-origin, problem+json | `src/api/client.test.ts` |
| Approvals: not actionable, stale hash, comment to reject, confirm to approve, hash sent | `decision-bar.test.tsx`, `e2e/chapter13.mock.spec.ts` |
| Mock fidelity: 401, role, self-approval, stale hash, reason, not pending, cost hidden | `src/mocks/governance.test.ts` |
| No mocks in production builds | `npm run verify:dist` (`scripts/check-no-mocks.mjs`); worker removed by the Vite plugin; nginx returns 404 for it |
