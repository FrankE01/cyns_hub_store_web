# Base image with Node 22 and Corepack pnpm
FROM node:22-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.18.0 --activate

WORKDIR /app

# Dependencies stage
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Builder stage
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG IMAGE_REMOTE_HOSTS=res.cloudinary.com
ENV NEXT_TELEMETRY_DISABLED=1 \
    IMAGE_REMOTE_HOSTS=$IMAGE_REMOTE_HOSTS
RUN pnpm build

# Production runner stage
FROM base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME="0.0.0.0"

# Coolify HTTP health checks run inside the container and need curl or wget.
RUN apk add --no-cache curl

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
# next start reloads next.config.ts. Without it, Cache Components/PPR stay off
# and prerendered storefront routes fail with a static-to-dynamic error.
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/proxy.ts ./proxy.ts
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules

EXPOSE 3000

# Used when Coolify's dashboard health check is disabled. Path matches GET /health.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD curl --fail --silent --show-error http://localhost:3000/health > /dev/null || exit 1

CMD ["node_modules/.bin/next", "start"]
