# Route migration (Stage 3)

Stage 3 folded 13 sidebar screens into the screens that own the same records. Every old URL still works: it redirects to
the new location and keeps record ids and query parameters. The redirects are client-side, inside the signed-in layout,
so a signed-out user goes to sign-in first. Each target has its own permission check, so a redirect never opens a
screen the user could not open directly (`e2e/navigation.mock.spec.ts`). The code is in
`src/app/router/legacy-redirects.tsx` and `router.tsx`. The tests are `legacy-redirects.test.ts` and
`e2e/navigation.mock.spec.ts`.

Keep these redirects for at least one release after Stage 3 ships. Bookmarks, emails and notifications created before it
point at the old URLs.

## Retired routes

| Old route (screen) | New location | Parameters |
|---|---|---|
| `/sales/rfqs` (UI-SA-03 list) | `/sales/enquiries?view=open_rfqs` | all kept |
| `/sales/inventory` (UI-SA-07) | `/sales/enquiries?view=open_rfqs` (availability is on Enquiry 360) | all kept |
| `/sales/communications` (UI-SA-08) | `?id=FUP-…` → `/sales/followups/FUP-…`, which resolves to the quotation's Follow-ups tab. `?tab=done` → `/sales/quotations?view=followups&fstate=done`. `?tab=quotes` → `?view=awaiting_approval`. Otherwise → `/sales/quotations?view=followups` | |
| `/sales/followups` | `/sales/quotations?view=followups` | all kept |
| `/sales/activity` (UI-SA-09) | `?entity=ENQ-…` → Enquiry 360. `QUO-…` → the quotation. `CUST-…` → `/sales/customers/CUST-…?tab=activity`. Otherwise → `/sales/reports?report=activity` | |
| `/procurement/shortages` (UI-PR-02) | `/procurement/requisitions?tab=shortages` | all kept, including `focus=SHT-…` |
| `/procurement/quotations` (UI-PR-07 queue) | `/procurement/rfqs?view=quotes_to_review` | `queue` dropped (the view replaces it) |
| `/procurement/comparisons` (UI-PR-08 list) | `/procurement/rfqs?view=comparisons` | all kept |
| `/procurement/selection` | `/procurement/rfqs?view=comparisons` | all kept |
| `/procurement/selection/:id` (UI-PR-09) | `/procurement/comparisons/:id?select=1` (selection side sheet) | all kept |
| `/procurement/tracking` (UI-PR-12) | `/procurement/purchase-orders?view=open`; `?tab=delays` → `?view=delays` | |
| `/procurement/communications` (UI-PR-13) | `?fup=SFU-…` → `/procurement/supplier-followups/SFU-…`, which resolves to the RFQ's Reminders tab or the PO's Follow-ups tab. `?thread=…` → the mail thread. Otherwise → the purchase mailbox (`/platform/mail`, filtered) | |
| `/procurement/executions` (UI-PR-14) | `/platform/agents?agent=AG-04` | all kept |
| `/platform/agents?tab=usage` (interim Stage 3 home of PROPOSED-OPS-COST) | `/platform/operations?tab=cost`, or `?tab=history` when a history filter is present | `udays, uq, uagent, ustatus, upage, usize` → `days, q, agent, status, page, size`. `/platform/operations` is a page again (ADR-022) |

These earlier redirects (from before Stage 3) are unchanged: `/approvals/:id`, `/agents/tasks/:id`, `/sales/inbox/:id`, `/procurement/mail/:id`, `/procurement/quotes/:id` and `/notifications`.

## Approvals as the start page (06-Dec-2026)

Owner decision: the approval queue is the default page after sign-in and for `/`. It is served at `/approvals`, the
Approvals sidebar item points there, and the sales and procurement Overview dashboards stay separate sidebar pages.

| Route | Behaviour |
|---|---|
| `/approvals` | The approval queue (UI-PL-02). Until now it redirected to `/platform/approvals`. |
| `/platform/approvals` | Redirects to `/approvals`, all query parameters kept (`?tab=pending`, `?tab=delegation`). |
| `/platform/approvals/:id` | Unchanged (UI-PL-03). It highlights the Approvals sidebar item. |
| `/` and sign-in | `/approvals` for every role with `approvals.read`, the administrator included. Stores and Quality have no approvals access: they go to the first sidebar page they may open (Procurement overview). |
| `/login?next=…` | Followed only to a same-site path the user may open (`allowedNext` in `src/constants/roles.ts`). Otherwise the start page. |


## New routes

| Route | Purpose |
|---|---|
| `/sales/followups/:id` | Notification link of JOB-02 (`followup_due`). It fetches the follow-up and goes to `/sales/quotations/{quotation}?tab=followups&fup={id}`. If the follow-up is unknown it shows the API error (for example `NOT_FOUND`), never a blank page or a different record. |
| `/procurement/supplier-followups/:id` | It goes to the RFQ's Reminders tab (supplier reminders) or the PO's Follow-ups tab (delay follow-ups). |

## Backend change

There is one. The notification created by JOB-02 (`app/agents/sales/capabilities.py`) used to link to `/sales/followups`
(the queue). It now links to `/sales/followups/{id}`, so the notification opens the follow-up itself. Notifications
created before the change still work, because `/sales/followups` redirects to the queue. No API schema changed.
`tests/test_jobs.py::test_job02…` asserts the new link.

## Counts

| | Before Stage 3 | After Stage 3 | After Operations & cost restored (ADR-022) |
|---|---|---|---|
| Sidebar items (production) | 29 | 16 | 18 (+ Operations & cost, + Mailboxes for the platform admin) |
| Sidebar items (development, admin/operator) | 29 | 17 (+ Mail simulator) | 19 (+ Mail simulator) |
| Screen routes | 49 (31 list + 18 detail) | 36 (19 list + 17 detail) | 37 (20 list + 17 detail) |
| Notification-link resolvers | 0 | 2 | 2 |
| Redirect routes | 8 | 21 (14 for Stage 3 + 7 earlier) | 20 (`/platform/operations` is a page again; `?tab=usage` is redirected inside the Agent monitor) |
| Documented screen IDs reachable | 29 sidebar + detail/unlisted | all of them (`screens.test.ts` checks the 29) | all of them, plus PROPOSED-OPS-COST and PROPOSED-MAILBOXES in the sidebar |
