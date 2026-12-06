# CLAUDE.md — agent-frontend

Operator console (React 19 + TypeScript + Vite + Tailwind 4) for the AG-02/AG-04 agents. The API, workers, database,
business rules and approvals live in the separate **agent-backend** repository. Read its `CLAUDE.md` and `docs/` before
changing behaviour.

## Rules
1. **No business logic here.** Prices, totals, scores, dates, permissions and approval eligibility come from the API. The UI displays them
   and sends user input. Never compute or round money in the browser, except for display formatting (INR, Indian grouping).
2. **Same-origin only.** Use relative URLs (`/api/v1/...`) through `src/api/client.ts`. Do not add an absolute API base URL, `credentials: "include"`
   or CORS workarounds. The dev proxy (`vite.config.ts`) and nginx (`deploy/nginx.conf.template`) forward `/api`; nginx also forwards exactly `/auth/outlook/callback` (the Outlook OAuth redirect).
3. Mutations send `X-CSRF-Token` (handled by `src/api/client.ts`). Edits send `If-Match` with `row_version`. Retried actions send an `Idempotency-Key`.
4. Simulated data (`data_mode: "simulated"`) must show the "Simulated" badge. Never hide gaps, conflicts or unparsed fields.
5. Text from emails and supplier documents is untrusted: render it as text, never with `dangerouslySetInnerHTML`.
6. Approval screens show the artifact hash and send it back with the decision. Never offer an approve button the API says is not actionable.

## Layout
- `src/api/`: fetch client (cookie session, CSRF, If-Match, Idempotency-Key, problem+json), error mapper, query keys, SSE, types.
- `src/app/`: router (lazy routes and permission guards), layouts, providers, error boundaries, `config/env.ts` (mock/demo switches).
- `src/components/`: `ui/` (shadcn primitives), `layout/`, `shared/` (domain display parts), `data-table/`, `forms/`, `feedback/`.
- `src/features/{sales,procurement,platform,auth}/`: one folder per screen group (pages, components, query hooks).
- `src/mocks/`: MSW handlers and the Chapter 13 fixtures, for development (`npm run dev:mock`) and tests only. They mirror the
  backend's server-side checks; keep them in step when the API changes.
- `e2e/`: Playwright (mock flow, axe, screenshots, opt-in live run). `docs/`: screen coverage, implementation notes, design system.
- `deploy/nginx.conf.template`: production server, security headers and proxy. `Dockerfile`: multi-stage build, nginx on :8080.

## More rules
7. Mock mode must stay development-only: never import `@/mocks` outside `main.tsx`'s `MOCK_MODE` branch and tests.
   `npm run verify:dist` must pass.
8. Show API numbers (scores, money, quantities) as returned, through the display formatters in `src/utils/`. Never re-round
   them into different values.
9. Each detail-page column is `grid min-w-0 grid-cols-1`, so wide content scrolls inside its panel.
10. When adding a screen, update `docs/screen-coverage.md` and add it to `e2e/a11y.spec.ts`. A new sidebar item also needs
    its "About this page" entry in `src/constants/page-help.ts` (plain language, describe only what the page does).

## Commands
```bash
npm install && npm run dev        # dev server :5173, proxies /api to VITE_API_TARGET (default http://127.0.0.1:8000)
npm run dev:mock                  # same console on MSW fixtures, no backend
npm run lint | typecheck | test | build | verify:dist | check
npm run test:e2e -- --project=mock   # Playwright Chapter 13 (fixtures) + axe; E2E_CHANNEL=chrome to use installed Chrome
docker compose up --build         # nginx on 127.0.0.1:8080, API_UPSTREAM=http://host.docker.internal:8000
```
Hooks (Husky): pre-commit = ESLint on staged files; pre-push = `npm run check`. Don't claim checks pass unless you ran them.
