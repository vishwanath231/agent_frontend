# agent-frontend: build the React console, serve it with nginx, and reverse-proxy /api to agent-backend.
# Base images pinned by digest (as built and rehearsed 05-Dec-2026); bump deliberately, then rebuild and re-run the checks.
FROM node:22-alpine@sha256:4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694 AS build
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY . .
RUN npm run build

FROM nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10
# API_UPSTREAM: where agent-backend listens, e.g. http://api:8000 (same network) or http://host.docker.internal:8000
ENV API_UPSTREAM=http://host.docker.internal:8000
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
