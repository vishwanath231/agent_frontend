# CLAUDE.md — agent-frontend

Operator console (React 19 + TypeScript + Vite + Tailwind 4) for the AG-02/AG-04 agents. The API, workers, database,
business rules and approvals live in the separate **agent-backend** repository. Read its `CLAUDE.md` and `docs/` before
changing behaviour.

## Rules
1. **No business logic here.** Prices, totals, scores, dates, permissions and approval eligibility come from the API. The UI displays them
   and sends user input. Never compute or round money in the browser, except for display formatting (INR, Indian grouping).
2. **Same-origin only.** Use relative URLs (`/api/v1/...`) through `src/api.ts`. Do not add an absolute API base URL, `credentials: "include"`
   or CORS workarounds. The dev proxy (`vite.config.ts`) and nginx (`deploy/nginx.conf.template`) forward `/api`.
3. Mutations send `X-CSRF-Token` (handled by `api.ts`). Edits send `If-Match` with `row_version`. Retried actions send an `Idempotency-Key`.
4. Simulated data (`data_mode: "simulated"`) must show the "Simulated" badge. Never hide gaps, conflicts or unparsed fields.
5. Text from emails and supplier documents is untrusted: render it as text, never with `dangerouslySetInnerHTML`.
6. Approval screens show the artifact hash and send it back with the decision. Never offer an approve button the API says is not actionable.

## Layout
- `src/api.ts`: fetch wrapper (cookie session, CSRF, problem+json errors).
- `src/auth.tsx`: session and permissions.
- `src/ui.tsx`: shared components and the `useApi` hook.
- `src/pages/*`: screens.
- `deploy/nginx.conf.template`: production server and proxy.
- `Dockerfile`: multi-stage build that serves with nginx on port 8080.

## Commands
```bash
npm install && npm run dev        # dev server :5173, proxies /api to VITE_API_TARGET (default http://127.0.0.1:8000)
npm run lint | typecheck | build | check
docker compose up --build         # nginx on 127.0.0.1:8080, API_UPSTREAM=http://host.docker.internal:8000
```
Hooks (Husky): pre-commit = ESLint on staged files; pre-push = `npm run check`. Don't claim checks pass unless you ran them.
