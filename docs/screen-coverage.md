# Screen coverage matrix

Screen IDs are from the implementation document (Ch 7 screen catalogue, Ch 12 API contracts, Ch 17 UI rules). Each row
lists where the screen lives after Stage 3 (route, view or tab), the main APIs, the governed actions, and how it is tested.
No screen ID was removed. Stage 3 changed where some screens live: they became views, tabs or side sheets of the screen
that owns the same records. The redirects are in [route-migration.md](route-migration.md).

**Test columns.**
- *Unit*: a Vitest/RTL test (`src/**/*.test.tsx`).
- *E2E*: a Playwright mock spec: `chapter13`, `followups`, `navigation`, `sla`, `send-window`, `policies` or `daily-summaries`.
- *axe*: `e2e/a11y.spec.ts` (WCAG 2.1 A/AA in mock mode), on the route, view or tab given.
- *Shot*: a screenshot in `docs/screenshots/` (`e2e/screenshots.spec.ts`, `SCREENSHOTS=1`).

**Views and tabs.**
- `?view=` selects a list view and `?tab=` a page tab. Both are in the URL, so they can be bookmarked and survive reload and Back.
- The first view or tab is the default and adds nothing to the URL.

## Sidebar (Stage 3)

The sidebar has 18 items in production builds: the 16 consolidated items, Operations & cost (restored, ADR-022) and
Mailboxes (platform admin only). The Mail simulator is one more item, shown only outside production and only to platform
admins and agent operators. Each role sees only the items it can open (`src/constants/screens.ts`, `showInNav`;
tested per role in `src/constants/screens.test.ts` and `e2e/navigation.mock.spec.ts`). Business roles keep their own
restricted navigation; only the platform admin sees every module.

| Section | Item | Route | Hosts |
|---|---|---|---|
| — | Approvals | `/approvals` (default start page); details `/platform/approvals/:id` | UI-PL-02, UI-PL-03 |
| Sales & CRM | Overview | `/sales` | UI-SA-01 |
| | Enquiries | `/sales/enquiries` | UI-SA-02, UI-SA-03, UI-SA-07 |
| | Quotations | `/sales/quotations` | UI-SA-06, UI-SA-08 |
| | Pipeline | `/sales/opportunities` | UI-SA-05 |
| | Customers | `/sales/customers` | UI-SA-04, UI-SA-09 |
| | Reports | `/sales/reports` | UI-SA-10 |
| Procurement | Overview | `/procurement` | UI-PR-01 |
| | Requisitions | `/procurement/requisitions` | UI-PR-03, UI-PR-02 |
| | RFQs | `/procurement/rfqs` | UI-PR-06, UI-PR-07, UI-PR-08, UI-PR-09, UI-PR-13 |
| | Purchase orders | `/procurement/purchase-orders` | UI-PR-10, UI-PR-12, UI-PR-11 (via approval) |
| | Suppliers | `/procurement/suppliers` | UI-PR-04, UI-PR-05 |
| | Reports | `/procurement/reports` | UI-PR-01 reports |
| Admin | Agent monitor | `/platform/agents` | UI-PL-04, UI-PR-14 |
| | Agent Flow | `/platform/agent-flow` | PROPOSED-AGENT-FLOW |
| | Operations & cost | `/platform/operations` | PROPOSED-OPS-COST |
| | Mailboxes (platform admin only) | `/platform/mail` | PROPOSED-MAILBOXES (also reached from UI-PR-13 and record Emails tabs) |
| | Audit log | `/platform/audit` | UI-PL-05 |
| | Settings | `/platform/admin` | UI-PL-06 |
| | Mail simulator (development only) | `/platform/mail-simulator` | UI-PL-08 |

UI-PL-07 Notifications is not in the sidebar. It opens from the bell ("View all") and global search.

Every sidebar item above (20, with the Mail simulator) has an **About this page** panel opened from its page header
(content: `src/constants/page-help.ts`; design: [design-system.md](design-system.md#page-help-about-this-page)). Tested
in `src/constants/page-help.test.ts` (coverage and writing rules), `src/components/page-help/page-help.test.tsx`
(behaviour) and `e2e/page-help.mock.spec.ts` (every page, keyboard, state kept, phone, dark theme, axe).

### Platform admin: visibility and authority (ADR-022)

The platform admin sees every module but holds no business authority. The API refuses the writes; the console hides the
controls and shows the page read-only (`e2e/navigation.mock.spec.ts` "platform admin", `e2e/policies.mock.spec.ts`).

| Area | Admin can | Admin cannot |
|---|---|---|
| Sales (enquiries, quotations, pipeline, customers, reports) | Read every row | Edit or submit quotations, see internal cost and margin, draft or request approval of follow-ups, send |
| Procurement (requisitions, RFQs, orders, suppliers, reports) | Read | Edit, select a supplier, record a GRN, send reminders |
| Approvals | Read the decision package and history | Approve, reject or request changes (policies refuse admin approvers) |
| Policies | Read; change operational policies with a reason | Change approval or financial policies; see the margin floor (needs `policies.margin_view`) |
| Platform (Agent monitor, Operations & cost, Audit log, Settings, agent controls, emergency stop, Mailboxes, Mail simulator in development) | Full use, as before | Credit override; any action on behalf of a business role |

## Sales & CRM (AG-02)

| ID | Screen | Stage 3 location | Main APIs | Governed actions / rules shown | Unit | E2E | axe | Shot |
|---|---|---|---|---|---|---|---|---|
| UI-SA-01 | Sales overview | `/sales` | `GET /sales/summary`, approvals, followups | KPI counts come from the summary endpoint and link to filtered views | | | ✓ | ✓ |
| UI-SA-02 | Customer enquiries (inbox) | `/sales/enquiries`. Views: All, New, Needs info, Open RFQs | `GET /sales/enquiries` (paged) | Classification confidence < 0.7 highlighted. If the list is capped, a note says views and search cover only the loaded rows. Simulate email only in development and with `mail.simulate` | | ✓ | ✓ | |
| UI-SA-03 | Enquiry 360 / quote pack; RFQ list | `/sales/enquiries/:id`; list = Enquiries → **Open RFQs** view | enquiry detail, quote-pack, mail thread | Extracted fields with evidence, gaps and conflicts; Simulated badge on peer data; untrusted email shown as text; activity history filterable by actor | | ✓ | ✓ | ✓ |
| UI-SA-04 | Customers / customer 360 | `/sales/customers[/:id]` (tabs) | customers | Read-only master data | | | ✓ | |
| UI-SA-05 | Opportunities | `/sales/opportunities` | opportunities, stage | Stage change sends `If-Match`; "won" needs a customer PO reference | | | ✓ | |
| UI-SA-06 | Quotations / builder | `/sales/quotations[/:id]`. Views: All, Draft, Awaiting approval, Awaiting customer, Follow-ups, Closed. Detail tabs: Quotation, Follow-ups | quotations, PATCH, submit, retry-send, pdf | Edits supersede a pending approval; totals and margin from the API; cost hidden by role; PDF preview of the exact version | ✓ | ✓ | ✓ | ✓ |
| UI-SA-07 | Inventory availability | Availability panel on Enquiry 360. Former `/sales/inventory` → Enquiries Open RFQs view | availability on enquiry lines | Simulated (AG-03 stub) badge | | | ✓ | |
| UI-SA-08 | Communications (customer follow-ups) | Quotations → **Follow-ups** view (`?view=followups`); quotation **Follow-ups** tab (`?tab=followups&fup=`) | followups, authorisation, send | Drafts only; send needs an approved authorisation and goes through the backend execution service; send window enforced by the server | | ✓ | ✓ | ✓ |
| UI-SA-09 | Activity | History on Enquiry 360, Quotation and Customer (`?tab=activity`), filterable by actor (people, agents, peer systems, executions, system); org-wide activity: Reports | audit history, tasks | Read-only; trace links only with `agents.read` | | ✓ | ✓ | |
| UI-SA-10 | Reports | `/sales/reports` | report endpoints | CSV export of what the API returned | | | ✓ | |

## Procurement & Supplier (AG-04)

| ID | Screen | Stage 3 location | Main APIs | Governed actions / rules shown | Unit | E2E | axe | Shot |
|---|---|---|---|---|---|---|---|---|
| UI-PR-01 | Procurement overview (+ reports) | `/procurement`, `/procurement/reports` | `GET /procurement/summary`, reports | KPI links to views | | | ✓ | ✓ |
| UI-PR-02 | Material shortages | Requisitions → **Shortages** tab (`?tab=shortages&focus=`) | shortages | Provisional vs confirmed demand (OQ-12); the calculation in a side sheet | | | ✓ | |
| UI-PR-03 | Purchase requisitions | `/procurement/requisitions[/:id]` | requisitions | Sizing calculation (MOQ, lot) shown from the API | | | ✓ | |
| UI-PR-04 | Supplier directory | `/procurement/suppliers` | suppliers, by item | Approved / not approved | | | ✓ | |
| UI-PR-05 | Supplier 360 / scorecard | `/procurement/suppliers/:id`. Tabs: items, documents, quality, emails, profile, timeline | supplier detail | OTD with its basis; documents; emails as untrusted text | | | ✓ | |
| UI-PR-06 | RFQ management | `/procurement/rfqs[/:id]`. Views: All, Open, Quotes to review, Comparisons, Closed. Detail tabs: Suppliers & send, Supplier quotes, Comparison, Reminders, Emails, Activity | rfqs, suppliers, submit-send, close, retry | An unapproved supplier needs an exception reason (PR-BR-06); sending only through AP-RFQ-SEND | | ✓ | ✓ | ✓ |
| UI-PR-07 | Supplier quotation review | `/procurement/quotations/:id`. Queue: RFQs → **Quotes to review** view, RFQ **Supplier quotes** tab | supplier-quotations, PATCH review | Source beside extracted values; confidence < 0.7; review note required; parse failures and supersession shown | | ✓ | ✓ | ✓ |
| UI-PR-08 | Quotation comparison | `/procurement/comparisons/:id`; summary on the RFQ **Comparison** tab; list = RFQs → **Comparisons** view | comparison, recompute | Scores and landed cost exactly as the API returns them; the recommendation is a suggestion; recompute blocked while frozen | | ✓ | ✓ | ✓ |
| UI-PR-09 | Recommendation & selection | Side sheet on the comparison (`/procurement/comparisons/:id?select=1`) | selection | Reason required; exception reason for a non-eligible supplier (B3); DEMAND_PROVISIONAL / QUOTE_NOT_ACCEPTED explained; raises AP-SUP-SELECT; users without `procurement.select` see why instead of the form | ✓ | ✓ | ✓ | ✓ |
| UI-PR-10 | Purchase orders | `/procurement/purchase-orders[/:id]`. Views: Open, Late / delays, All. Detail tabs: Order, Emails, Follow-ups | POs, pdf, confirmation, grn, retry-send | Read-only lines (no PO edit endpoint); GRN simulated; a late ETA starts WF-04; KPI cards count the full (uncapped) PO list | | | ✓ | |
| UI-PR-11 | PO approval panel | Inside `/platform/approvals/:id` (AP-PO-ISSUE) | PO detail | Live PO vs approved hash | | | | |
| UI-PR-12 | PO tracking & delays | Purchase orders → **Open** and **Late / delays** views; `/procurement/delays/:id` | POs, delays | Delay pack; supplier follow-up on the PO Follow-ups tab | | ✓ | ✓ | |
| UI-PR-13 | Supplier communications | **Emails** tabs on RFQ, PO and Supplier 360; RFQ **Reminders** and PO **Follow-ups** tabs; purchase mailbox at `/platform/mail` | threads, supplier follow-ups | Untrusted text; reminder drafts need approval before sending | | ✓ | ✓ | |
| UI-PR-14 | Execution history | Agent monitor filtered to the procurement assistant (`/platform/agents?agent=AG-04`) | tasks, workflows (AG-04 owns WF-02, WF-04) | Read-only | | ✓ | ✓ | |

## Platform

| ID | Screen | Stage 3 location | Main APIs | Governed actions / rules shown | Unit | E2E | axe | Shot |
|---|---|---|---|---|---|---|---|---|
| UI-PL-01 | Sign in & start page | `/login` | auth/login, auth/me | Account-type cards for the configured roles except Stores, Quality, Agent Operator and Auditor (those sign in with the form; administrator first, selected by default, "Full Access"; selection grants nothing); demo sign-in when the server offers it (auth/demo, auth/demo-login: email filled, automatic sign-in, paused after Sign out); browser password-manager autofill; remember own email (opt-in); start page `/approvals`; demo emails only in dev/demo builds | | ✓ | ✓ | ✓ |
| UI-PL-02 | Approval inbox | `/approvals` (first sidebar item, default start page) | approvals, delegate | Waiting for me / pending / decided; SLA and expiry | | ✓ | ✓ | |
| UI-PL-03 | Approval detail & decision | `/platform/approvals/:id` | approval, decision | Ten-section package; hash check; decide only when `actionable`; a stale or unverifiable artifact blocks deciding; comment required to reject or request changes; the artifact hash is sent with the decision | ✓ | ✓ | ✓ | ✓ |
| UI-PL-04 | Agent monitor | `/platform/agents` (+ task, workflow, trace). Agent filter `?agent=`; tabs include Daily summaries and AI usage | agents, tasks, workflows, events, jobs, metrics, daily-summaries | Pause/resume needs a reason; Run now only in dev/test/demo with `agents.control`; daily summary lists P1/P2 (reported unavailable), SLA breaches and high-severity events separately | ✓ | ✓ | ✓ | ✓ |
| PROPOSED-AGENT-FLOW | Agent Flow (not in the spec) | `/platform/agent-flow` (Admin, below Agent monitor; `agents.read`): **System overview**, **Agent flow**, **Cross-agent workflows**, **Skills and tools**, **Execution flow** views; business / technical toggle. Also the **Flow** tab of an agent (Agent monitor), the **Execution flow** tab of a task, and **View flow** on task and workflow detail | `GET /flow/catalog`, `GET /flow/execution`, `GET /workflows` | Read-only diagrams (no editing). Relationships come from the backend's code-derived catalog; restricted interfaces (AG-03/05/08) drawn as interfaces, never as agents; ERP not applicable. Execution shows only what the step log, tasks, tool calls, skill executions, LLM runs and approvals recorded: missing values say "Not recorded"; unreached steps "Pending" / "Not executed". No prompts, credentials or event payloads. Diagram library lazy-loaded | ✓ | | ✓ | |
| PROPOSED-OPS-COST | Operations & cost (not in the spec) | `/platform/operations` (Admin; `agents.read`): **Overview**, **Cost & usage**, **Gateway**, **Usage history** tabs. The former Agent monitor `?tab=usage` redirects here | `GET /usage/operations`, `GET /usage/summary`, `GET /usage/runs`, `GET /llm/gateway`, `GET /llm/stats` | Aggregates only; single executions open on the Agent monitor. Every amount, rate and count comes from the API; estimated cost, provider-reported cost (not available) and the configured budget are labelled apart; unavailable figures show "—" with the reason; gateway keys shown as configured / not configured only; history filtered and paged on the server | ✓ | ✓ | ✓ | ✓ |
| UI-PL-05 | Audit log | `/platform/audit` | audit, audit/verify | Chain verification by the server; CSV export | | ✓ | ✓ | |
| UI-PL-06 | Settings (admin & policies) | `/platform/admin` (+ skill detail) | system, policies, skills, users, emergency-stop | Emergency stop needs a reason; required skills locked; approval and financial policies read-only for platform admins (S-5) | | ✓ | ✓ | ✓ |
| PROPOSED | Mail connection (not in the spec) | `/platform/admin?tab=mail` | `GET /mail/connections/outlook` and actions | Outlook state from the API; sending shown, never switched on here | ✓ | | ✓ | |
| UI-PL-07 | Notifications | `/platform/notifications` (bell, search) | notifications, SSE | Mark read; deep links resolve to the record (`/sales/followups/:id`, `/procurement/supplier-followups/:id`) | | ✓ | ✓ | |
| UI-PL-08 | Mail simulator | `/platform/mail-simulator` (sidebar only outside production, for admins and operators) | mail/inbound (dev only), outbox | Chapter 13 fixtures; injection fixture shown and delivered as text | | ✓ | ✓ | ✓ |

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
| Role sidebar, screen-id traceability, every sidebar/search target has a route | `src/constants/screens.test.ts` |
| Old URLs keep record ids and query parameters; targets keep their own permission check | `src/app/router/legacy-redirects.test.ts`, `e2e/navigation.mock.spec.ts` |
| Deep links into views and tabs survive reload and Back | `e2e/navigation.mock.spec.ts` |
