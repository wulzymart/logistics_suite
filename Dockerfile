# syntax=docker/dockerfile:1

# fll_website: public marketing site. Calls the freight-Genie-c4 HTTP API.
# Stages:
#   dev     -> hot-reloading dev server (used by compose.dev.yaml)
#   runner  -> minimal production server via Next standalone output (default)

FROM oven/bun:1.4-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---------------------------------------------------------------------------
# Dependencies (cached on package.json + bun.lock)
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ---------------------------------------------------------------------------
# Development: source is bind-mounted by compose; node_modules/.next come from
# anonymous/named volumes so the host mount does not hide them.
# ---------------------------------------------------------------------------
FROM base AS dev
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["bun", "dev"]

# ---------------------------------------------------------------------------
# Production build (Next standalone output)
# ---------------------------------------------------------------------------
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# ---------------------------------------------------------------------------
# Production runtime: only the traced standalone server.
# ---------------------------------------------------------------------------
FROM node:26-trixie-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
