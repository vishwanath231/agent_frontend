# agent-frontend: build the React console, serve it with nginx, and reverse-proxy /api to agent-backend.
FROM node:22-alpine AS build
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
# API_UPSTREAM: where agent-backend listens, e.g. http://api:8000 (same network) or http://host.docker.internal:8000
ENV API_UPSTREAM=http://host.docker.internal:8000
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
