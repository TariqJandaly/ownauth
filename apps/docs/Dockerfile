# Build context: apps/docs (Coolify: base directory /apps/docs)
FROM node:24-alpine AS build
WORKDIR /app

# Astro 7 requires Node >= 22.23.4; node:22-alpine currently resolves to 22.23.2.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# public/r is committed, so the registry mirror is part of the image without
# needing the auth service at build time.
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --retries=5 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
