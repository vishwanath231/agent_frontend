# agent-frontend: operator console for the AG-02 / AG-04 agents

A React 19, TypeScript, Vite 6 and Tailwind 4 single-page app (shadcn/ui on Radix) for:
- **Sales executives and heads:** enquiries, the quote pack, quotations and follow-ups.
- **Purchase staff and stores:** shortages, PRs, RFQs, supplier quotations, comparison, selection, POs, tracking and delays.
- **Approvers:** one approval inbox and detail screen for every governed action.
- **Operators, admins and auditors:** the agent monitor, traces, skills, policies, emergency stop, the audit chain and the mail simulator.

It is a separate service from **agent-backend** (the API, workers and database), and it holds no business logic. The
backend enforces every rule, calculation, permission and approval. It also removes cost and margin data for roles that may
not see them. Hiding a button in the UI is a convenience, never the control.

Screens follow the implementation document: Ch 7 (screens), Ch 12 (API), Ch 13 (scenario), Ch 17 (UI rules) and Ch 19.
See [docs/screen-coverage.md](docs/screen-coverage.md) for the coverage matrix and
[docs/implementation-notes.md](docs/implementation-notes.md) for differences, backend gaps and test status.

## How it talks to the backend

The browser only ever talks to this service. Requests to `/api/*`, `/healthz` and `/readyz` are reverse-proxied to agent-backend:
- **Development:** Vite does the proxying (`VITE_API_TARGET`).
- **Container:** nginx does it (`API_UPSTREAM`, `deploy/nginx.conf.template`).

UI and API therefore share one origin. The `HttpOnly` session cookie and the `X-CSRF-Token` header work without CORS. The
client (`src/api/client.ts`):
- uses relative URLs only;
- adds `X-CSRF-Token` to every mutation;
- sends `If-Match` on edits and `Idempotency-Key` on retries;
- maps problem+json errors through `src/api/error-mapper.ts`.

## Run

```bash
npm install                     # also enables the git hooks (Husky)
cp .env.example .env.local      # VITE_API_TARGET=http://127.0.0.1:8000 (where agent-backend runs)
npm run dev                     # http://localhost:5173 against the real API
npm run dev:mock                # the same console on MSW fixtures (Chapter 13 snapshot), no backend needed
```
Mock mode can only start in a development build (`VITE_ENABLE_MOCKS=true`, set by `.env.mock`):
- The topbar shows "Demo mode · mocks".
- Any password works for the demo identities.
- Production builds cannot enable it. The worker script is removed from `dist`, `npm run verify:dist` fails if mock code
  remains, and nginx refuses the worker path.

Container (nginx on 127.0.0.1:8080):
```bash
docker compose up --build       # API_UPSTREAM defaults to http://host.docker.internal:8000
```
nginx sends these security headers:
- CSP: same-origin only, plus `frame-src blob:` for the in-page PDF preview;
- `X-Frame-Options: DENY`, `nosniff` and `Referrer-Policy`.

It also caches hashed assets for a year and serves `index.html` for every other path (SPA routing).

## Checks and tests

| Command | What it does |
|---|---|
| `npm run lint` | ESLint (TypeScript, react-hooks, react-refresh; `dangerouslySetInnerHTML` is an error), zero warnings |
| `npm run typecheck` | `tsc -b` |
| `npm run test` | Vitest + React Testing Library + MSW (component, client, formatting and mock-governance tests) |
| `npm run build` | typecheck + production bundle in `dist/` |
| `npm run verify:dist` | fails if the production bundle contains mock code |
| `npm run check` | lint + typecheck + test + build + verify:dist; the **pre-push** hook runs this |
| `npm run test:e2e -- --project=mock` | Playwright: Chapter 13 on fixtures + axe (WCAG 2.1 A/AA) on every screen; starts `dev:mock` on :5174 |
| `SCREENSHOTS=1 npm run test:e2e -- --project=mock e2e/screenshots.spec.ts` | regenerates `docs/screenshots/` at 1280/1440/1920 |
| `E2E_LIVE=1 E2E_PASSWORD=… npm run test:e2e -- --project=live` | Chapter 13 against a real **dev/demo** backend (creates records there) |
| `npm run gen:api` | regenerates `src/api/generated/schema.d.ts` from the backend's OpenAPI document |

Playwright needs a browser: `npx playwright install chromium`, or use an installed one with `E2E_CHANNEL=chrome`.

**pre-commit** runs ESLint on the staged files through lint-staged. `.github/workflows/ci.yml` runs the checks, the
mock-mode end-to-end and axe suite, and the Docker build.

## Code layout

```
src/
  api/            client (fetch, CSRF, If-Match, Idempotency-Key), error mapper, query keys, SSE, types, generated OpenAPI types
  app/            router (lazy routes, permission guards), layouts, providers (Query, auth, theme), error boundaries, config/env
  components/
    ui/           shadcn/ui primitives (Radix)
    layout/       sidebar, topbar, breadcrumbs, Ctrl/Cmd+K search, notifications bell, user menu
    shared/       domain display parts: StatusBadge, SimulatedBadge, ConfidenceIndicator, EvidencePanel, DataGaps,
                  UntrustedText, HashDisplay, PdfPreview, MetricCard, Timeline …
    data-table/   TanStack Table + Virtual with URL state, filters, column visibility, CSV export
    forms/        Field, ReasonDialog, ConfirmDialog, Combobox
    feedback/     skeletons, empty/error states, processing indicator
  features/       sales/*, procurement/*, platform/*, auth: pages, components and query hooks per screen group
  mocks/          MSW handlers + Chapter 13 fixtures (development and tests only)
  utils/          INR (Indian grouping) and IST date formatting (display only)
e2e/              Playwright specs (mock, a11y, screenshots, live)
deploy/           nginx template
```
Design tokens and component rules: [docs/design-system.md](docs/design-system.md).
