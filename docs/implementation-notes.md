# Implementation notes: decisions, differences and backend gaps

**Source of truth:** `agent-backend/docs/AG-02_AG-04_Complete_Agent_Design_and_Implementation.docx` (Ch 7, 12, 13, 17, 19).
Where the build brief and the specification differ, the console follows the specification or the backend's actual API,
as listed below.

## Differences from the build brief

| Brief | What was built | Why |
|---|---|---|
| React 18 | React 19 (already in the repository) | Downgrading gains nothing and conflicts with the installed shadcn/radix versions |
| Separate approval screen for every action | One approval detail (UI-PL-03) with action-specific panels (e.g. UI-PR-11 for AP-PO-ISSUE) | P-04 defines one ten-section package for every action |
| UI-SA-07 as a panel | UI-SA-07 is a page (`/sales/inventory`) and also a section of the enquiry 360 | Easier to reach from navigation and search |
| Product brand | "OrderPilot", tagline "Sales & procurement agents" (`src/app/config/env.ts`, mark in `brand-mark.tsx` and `public/favicon.svg`); optional site label via `VITE_WORKSPACE_NAME`, empty by default | No brand is defined in the specification |
| Export to XLSX/PDF | CSV export of the rows the API returned | No export endpoint exists, and the browser must not build business documents |

## Backend gaps (the UI shows the state honestly and offers no fake action)

| Gap | Effect in the console |
|---|---|
| No task retry/cancel endpoint | Task detail shows status and attempts; no retry/cancel buttons |
| No PO edit endpoint | PO lines are read-only |
| No dashboard aggregate endpoint | Dashboards count rows from list endpoints (no business arithmetic) |
| SSE stream carries notifications only | Other screens refresh on focus/interval and after mutations |
| No clarification-draft endpoint for `needs_info` enquiries | Gaps are listed; the user replies through the normal mail flow |
| Enquiry correction (API-08 PATCH) has no reason field, though UI-SA-03 asks for one when overriding a high-confidence value | The correction dialogs say a reason cannot be stored; the audit log records the change |
| No PR cancel and no RFQ due-date change endpoints | Not offered |
| Supplier delay follow-up has no send endpoint | Shown as a draft with a note |
| No comparison list endpoint | `/procurement/comparisons` is derived from RFQs that have a `comparison_id` |
| Policies `PUT` takes no reason | The confirmation dialog says so; the audit log still records the change |
| Customer follow-up send (OQ-16) | Follows the backend: the user's explicit Send is the human approval, and the backend sends through the execution service on the existing thread |
| API forbids framing (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) | PDFs are fetched same-origin and previewed from a `blob:` URL (`PdfPreview`); nginx CSP allows `frame-src blob:` |

## Proposed additions (not in the specification)

- **Operations & cost** (`/platform/operations`, `agents.read`) shows estimated AI spend, calls, tokens and response time,
  spend per day by feature, shares by agent, feature, model and provider, and a server-paged run log.
  - **Data:** it reads the new read-only agent-backend endpoints `GET /api/v1/usage/summary` and `/usage/runs`, which
    aggregate `agent_runs` in SQL. They are recorded as PROPOSED in the backend's open questions.
  - **Not shown:** cache tokens and per-user spend, because the backend does not record them.
  - **Background jobs:** only their current state is available (Agent monitor → Jobs), because the backend keeps no
    job-run history.
- **Outlook mailbox** (Admin → Mail tab, `/platform/admin?tab=mail`; read with `policies.read`, change with
  `policies.write`) connects one Outlook account through Microsoft sign-in. It shows the connection state, the folder
  read, where new conversations are filed, the last sync and the server's last error (as text). Its actions are Connect /
  Reconnect, Sync now and Disconnect.
  - **Data:** agent-backend `GET /api/v1/mail/connections/outlook` and `POST …/connect | sync | disconnect` (backlog
    B-04, PROPOSED). The browser never sees a token. Connect only follows a same-site path or an `https` URL returned
    by the server.
  - **Sending** is shown, not controlled: it is on only when the server has `MAIL_MODE=outlook` and
    `ALLOW_EXTERNAL_SEND=true`, and only to `MAIL_ALLOWED_RECIPIENTS`.
  - **Mock mode:** Connect returns to the Mail tab as connected; nothing contacts Microsoft.
- **Agent Flow** (`/platform/agent-flow`, `agents.read`, sidebar below Agent monitor) draws read-only diagrams of the
  agents, restricted interfaces, skills, tools, workflows and approvals as implemented, and of one run's execution.
  - **Views:** System overview, Agent flow (AG-02 or AG-04, or one workflow), Cross-agent workflows (Chapter 13 and each
    workflow), Skills and tools (expandable, filtered by category), Execution flow (designed workflow, executed path, or
    both). Business view by default; the technical view adds ids, capabilities and wait keys. The same components are the
    agent's **Flow** tab, the task's **Execution flow** tab and the **View flow** buttons.
  - **Data:** agent-backend `GET /api/v1/flow/catalog` (relationships derived from the code: registries plus a static
    reading of each capability and workflow step) and `GET /api/v1/flow/execution?workflow_id= | task_id=` (persisted
    step log, tasks, tool calls, skill executions, LLM usage, approvals, events). Both read-only, `agents.read`; approval
    roles only with `policies.read`. Run picker reuses `GET /workflows`.
  - **Honesty:** a step is "Completed" only when its log entry shows it finished; unreached steps are "Pending" (run
    open) or "Not executed" (run ended); absent times, models or costs say "Not recorded". Gaps the code has are shown as
    gaps (e.g. nothing resumes the WF-02 `po_revise` wait; some allowlisted tools have no caller). Cost per task is listed
    as returned, never summed in the browser.
  - **Loading:** React Flow (`@xyflow/react`) and `@dagrejs/dagre` are imported only by `flow-canvas.tsx`, which loads
    lazily (98 KiB gzip) when a diagram first renders. The page, panel and execution view are separate lazy chunks.
    Effect on the sign-in path: +0.47 KiB gzip (sidebar entry, lazy route, About-this-page text, six utility classes).
    The catalog is cached for 10 minutes; an execution refreshes every 5 s only while its run is running; historical
    runs are never polled.
  - **Mock mode:** `src/mocks/flow.ts` holds catalog and execution responses captured from the real backend after the
    Chapter 13 scenario test (regenerate it when the catalog shape changes).
- **About this page** (every sidebar page) explains, in about 100 words, what the page is for, what you can do there, how
  it fits the process (automated steps, your steps and approvals tagged apart) and the next step.
  - **Content:** static text in `src/constants/page-help.ts`, written from each page's code and the backend's WF-01 /
    WF-02 / WF-04 definitions. No API request. It adds about 5.7 kB gzip to the shared `page-header` chunk.
  - **Out of scope:** Notifications (not in the sidebar) and detail pages have no panel.

## Mock mode

- **Switch:** `VITE_ENABLE_MOCKS=true` in a development build only (`npm run dev:mock`). `MOCK_MODE` is
  `import.meta.env.DEV && …`, so production builds drop the dynamic import.
- **Production safety:**
  - The Vite plugin `strip-mock-worker` deletes `mockServiceWorker.js` from `dist`.
  - `npm run verify:dist` fails the build if any mock code remains.
  - nginx returns 404 for the worker path.
- **Data:** a snapshot of Chapter 13 on 10-Dec-2026 (`src/mocks/data.ts`).
- **Server-side checks the mock mirrors:** session, permission, self-approval, approver role, artifact hash, reason, and
  cost hiding (tested in `src/mocks/governance.test.ts`).
- **Limitations:**
  - Data changes reset on reload; the session survives in `sessionStorage`.
  - Steps after the customer order is confirmed (selection → PO) answer 501 "not available in mock mode".
- **Topbar indicator:** "Demo mode · mocks", with a banner under the topbar.

## Security

- **Network:** same-origin relative URLs only. The UI never talks to PostgreSQL, Redis, workers, the LLM gateway, Anthropic or MCP.
- **Request headers:** `X-CSRF-Token` on every mutation, `If-Match` on edits, `Idempotency-Key` on retried actions.
- **Untrusted content:** email bodies, attachments and extracted text are rendered as text (`UntrustedText`).
  ESLint fails on `dangerouslySetInnerHTML`.
- **Hidden actions:** these are a convenience only. Every action is enforced by the API, and the UI maps 401/403/409/422 problem codes to messages.
- **Secrets:** `.env*` are git-ignored (except `.env.example` and the secret-free `.env.mock`). The live end-to-end test
  reads the demo password from `E2E_PASSWORD` at run time.
- **Password change (05-Dec-2026, production hardening):** *Account menu → Change password*
  (`features/auth/components/change-password-dialog.tsx`). It calls `POST /api/v1/auth/password`. The server enforces the
  password rules (at least 12 characters, not common, not containing the e-mail name) and signs out the user's other
  sessions. The dialog checks only length and that the two entries match, and shows the server's refusal as is.
- **Demo sign-in (06-Dec-2026, PROPOSED):** when the backend sets `DEMO_LOGIN_EMAIL` (development/test/demo only; refused
  in pilot/production), the login page asks `GET /api/v1/auth/demo`. That returns the account's e-mail and name, which the
  server checks in its database. The page fills the e-mail field and signs in through `POST /api/v1/auth/demo-login`: an
  ordinary server session (HttpOnly cookie + CSRF token), with no password anywhere in the browser. **Sign out** pauses the
  automatic sign-in on that device (`localStorage` flag `auth.demoAutoSignInPaused`, `features/auth/demo-sign-in.ts`).
  Then the password form stays for other users, with a "Continue as demo account" button. The demo e-mail is never in
  the bundle: off (the default) means no extra UI. The MSW mock answers "off". `e2e/helpers.ts` sets the pause flag, so
  form sign-ins never race the automatic one on a live backend.
- **nginx (`deploy/nginx.conf.template`):** also sends HSTS (honoured only over HTTPS) and `Cross-Origin-Opener-Policy`.
  It never proxies `/api/openapi.json` or `/api/docs`. Base images in the `Dockerfile` are pinned by digest.

## Test status (run on 2026-12-03, Windows 11, Node 22, Chrome stable)

| Check | Result |
|---|---|
| `npm run lint` (ESLint, zero warnings) | pass |
| `npm run typecheck` | pass |
| `npm run test` (Vitest + RTL + MSW, 6 files) | 34/34 pass |
| `npm run build` + `npm run verify:dist` | pass; no mock code in `dist` |
| `e2e/chapter13.mock.spec.ts` (Playwright, mock) | 8/8 pass |
| `e2e/a11y.spec.ts` (axe, WCAG 2.1 A/AA, 29 screens + login) | 30/30 pass after fixes (contrast tokens, landmark, names, focusable scroll regions) |
| `e2e/screenshots.spec.ts` (13 × 3 widths) | 13/13; the login shot timed out once in a long run and passed on retry |
| `e2e/live.chapter13.spec.ts` (real backend) | **Not run.** It is opt-in (`E2E_LIVE=1`, `E2E_PASSWORD`) because it writes records to the target database. The backend's own `tests/test_xwf01_scenario.py` covers the full chain |

Playwright's bundled Chromium was not installed on this machine; the runs used installed Chrome (`E2E_CHANNEL=chrome`).

### Agent Flow (run on 2026-12-06)

| Check | Result |
|---|---|
| `npm run check` (lint, typecheck, Vitest 18 files, build, verify:dist) | pass; 240/240 tests, incl. `agent-flow.test.tsx` (16: builders on the captured real catalog, execution status rules, fixture has no prompts / secrets / event payloads, page click + keyboard + technical view + dark theme + execution table, refused without `agents.read`, only `flow-canvas.tsx` imports the diagram library) |
| `e2e/a11y.spec.ts --grep AGENT-FLOW` (axe, installed Chrome) | 2/2 pass (system overview, execution flow) |
| Bundle (vite build + manifest) | sign-in path +0.45 KiB gzip against a control build of the same tree without the change (307.2 vs 306.7 KiB); no diagram-library code in the initial files; Agent Flow chunks 397.6 KiB raw / 131.7 KiB gzip, loaded on demand |
| Screenshots | `docs/screenshots/agent-flow-*.png` (1440 light / dark, 390 mobile; mock mode) |
| Stale-page recovery (`src/app/errors/stale-chunk.ts`) | after a release, a tab on the previous version reloads itself once when a lazy chunk is gone (no loop); otherwise "A new version is available". 2 unit tests; browser check on a production build |

