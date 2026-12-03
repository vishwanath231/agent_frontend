# agent-frontend: operator console for the AG-02 / AG-04 agents

A React 19, TypeScript, Vite and Tailwind single-page app for:
- sales executives and heads: enquiries, quotations, approvals;
- purchase staff: shortages, PRs, RFQs, supplier quotes, comparison, POs;
- operators, admins and auditors: agents, workflows, traces, skills, audit.

It is a separate service from **agent-backend**, the API, workers and database, and it holds no business logic. Every rule,
calculation, permission and approval is enforced by the backend, which also removes cost and margin data for roles that may not see it.

## How it talks to the backend

The browser only ever talks to this service. Requests to `/api/*`, `/healthz` and `/readyz` are reverse-proxied to agent-backend:
- **Development:** the Vite dev server does the proxying (`VITE_API_TARGET`).
- **Container:** nginx does it (`API_UPSTREAM`).

UI and API therefore share one origin. The backend's session cookie (`HttpOnly`) and the `X-CSRF-Token` header work without
cross-site cookies or CORS, and the client uses relative URLs (`src/api.ts`).

## Run

```bash
npm install                     # also enables the git hooks (Husky)
cp .env.example .env            # VITE_API_TARGET=http://127.0.0.1:8000 (where agent-backend runs)
npm run dev                     # http://localhost:5173
```
Container (nginx on 127.0.0.1:8080):
```bash
docker compose up --build       # API_UPSTREAM defaults to http://host.docker.internal:8000
```
nginx also sends the security headers (CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`), caches the hashed assets
for a year, and sends every other path to `index.html` (SPA routing).

## Checks and git hooks

| Command | What it does |
|---|---|
| `npm run lint` | ESLint (TypeScript, react-hooks, react-refresh), zero warnings allowed |
| `npm run typecheck` | `tsc -b` |
| `npm run build` | typecheck + production bundle in `dist/` |
| `npm run check` | lint + typecheck + build; the **pre-push** hook runs this |

**pre-commit** runs ESLint on the staged files through lint-staged. GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck,
build and the Docker image build. `HUSKY=0 git push` skips the hook.

`@typescript-eslint/no-explicit-any` is off for now, because API responses are untyped JSON. The planned follow-up is to type them
from the backend's Pydantic schemas (`app/schemas` in agent-backend, OpenAPI at `/api/openapi.json`).
