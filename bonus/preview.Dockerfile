# Isolated credential-free CI preview only; not the Lab6 production deployment.
FROM node:24.15.0-bookworm-slim
WORKDIR /workspace
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY mcp/package.json mcp/package-lock.json ./mcp/
RUN npm --prefix mcp ci --no-fund --no-audit && node mcp/node_modules/playwright/cli.js install --with-deps chromium
COPY . .
ENV VITE_FIREBASE_API_KEY="" VITE_FIREBASE_PROJECT_ID="" VITE_FIREBASE_APP_ID="" VITE_FIREBASE_AUTH_DOMAIN="" VITE_PUSHER_KEY="" VITE_PUSHER_CLUSTER="" VITE_SENTRY_DSN=""
RUN git init -q && git add src server scripts mcp/src bonus/src package.json package-lock.json && npm run build:web && npm run build:api && npm --prefix mcp run build
CMD ["node", "scripts/bonus-preview.mjs"]
