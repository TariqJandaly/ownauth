# syntax=docker/dockerfile:1

# --- deps: install the whole workspace so workspace:* links resolve -----------
FROM node:22-alpine AS deps
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/config/package.json packages/config/
COPY packages/core/package.json packages/core/
COPY apps/auth-service/package.json apps/auth-service/
RUN pnpm install --frozen-lockfile

# --- build: emit the self-contained nitro server -----------------------------
FROM deps AS build
COPY . .
# public/r is gitignored: build it here or a fresh clone serves an empty registry
RUN pnpm --filter @ownauth/auth-service registry:build
RUN pnpm --filter @ownauth/auth-service build

# --- runtime: .output only (4.7 MB, bundles its own modules) -----------------
FROM node:22-alpine AS runtime
# The release tag, so /api/health reports what is actually running.
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    PORT=3000 \
    APP_VERSION=${APP_VERSION}
WORKDIR /app
COPY --from=build /repo/apps/auth-service/.output ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=10 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server/index.mjs"]
