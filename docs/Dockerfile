# syntax=docker/dockerfile:1.7-labs

FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat gcompat tzdata

# Install dependencies only when needed
FROM base AS deps

WORKDIR /app

# Install dependencies based on the preferred package manager
COPY docs/package.json docs/yarn.lock* docs/package-lock.json* docs/pnpm-lock.yaml* ./
COPY docs/patches ./patches

RUN \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Generate API schemas with the monorepo sources and workspace dependencies.
# The resulting JSON is copied into the standalone docs build below.
FROM base AS schema-deps
WORKDIR /workspace
COPY package.json yarn.lock ./
COPY --parents apps/admin/package.json ./
COPY --parents packages/*/package.json ./
COPY patches ./patches
RUN yarn install --frozen-lockfile

FROM schema-deps AS schemas
COPY apps/admin ./apps/admin
COPY packages ./packages
COPY docs ./docs
COPY --from=deps /app/node_modules ./docs/node_modules
WORKDIR /workspace/docs
RUN NODE_OPTIONS="--max-old-space-size=4096" yarn run prebuild

# Rebuild the source code only when needed
FROM base AS builder

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules

COPY docs/ ./
COPY --from=schemas /workspace/docs/public/openapi ./public/openapi

WORKDIR /app

RUN \
  if [ -f yarn.lock ]; then NODE_OPTIONS="--max-old-space-size=4096" yarn run build; \
  elif [ -f package-lock.json ]; then NODE_OPTIONS="--max-old-space-size=4096" npm run build; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && NODE_OPTIONS="--max-old-space-size=4096" pnpm run build; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3003
ENV HOSTNAME=0.0.0.0

RUN apk add --no-cache curl

RUN addgroup --system --gid 1001 nodejs

COPY --from=builder /app ./

EXPOSE 3003

CMD ["yarn", "start"]
