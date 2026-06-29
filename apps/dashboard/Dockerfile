# syntax=docker/dockerfile:1
# Multi-stage build for the Next.js control-plane (dashboard).
# Build context is the monorepo root: docker build -f apps/dashboard/Dockerfile .

# ---- deps: install workspace deps with pnpm ----
FROM node:24-alpine AS deps
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/dashboard/package.json apps/dashboard/package.json
RUN pnpm install --frozen-lockfile --filter dashboard...

# ---- builder: build the standalone output ----
FROM node:24-alpine AS builder
RUN corepack enable
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/dashboard/node_modules ./apps/dashboard/node_modules
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/dashboard ./apps/dashboard
ENV NEXT_TELEMETRY_DISABLED=1
# Select which env/.env.<env> file is baked into the build (cpg pattern).
# CI passes e.g. --build-arg BUILD_COMMAND=build:production.
ARG BUILD_COMMAND=build:staging

# Next collects route data during build, so server-side env validation needs
# non-secret placeholders. Real runtime values are injected by the platform
# (Railway env / secrets).
RUN DATABASE_URL=postgres://previews:previews@localhost:5432/previews \
  APP_URL=http://localhost:3000 \
  BETTER_AUTH_SECRET=build-placeholder-secret-min-32-chars \
  STORAGE_ENDPOINT=http://localhost:9000 \
  STORAGE_BUCKET=build-placeholder-bucket \
  STORAGE_ACCESS_KEY_ID=build-placeholder \
  STORAGE_SECRET_ACCESS_KEY=build-placeholder \
  pnpm --filter dashboard ${BUILD_COMMAND}

# ---- runner: minimal runtime image ----
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# standalone server + static assets (paths are relative to the tracing root = repo root)
COPY --from=builder --chown=nextjs:nodejs /repo/apps/dashboard/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/dashboard/.next/static ./apps/dashboard/.next/static
COPY --from=builder --chown=nextjs:nodejs /repo/apps/dashboard/public ./apps/dashboard/public

USER nextjs
EXPOSE 3000
CMD ["node", "apps/dashboard/server.js"]
