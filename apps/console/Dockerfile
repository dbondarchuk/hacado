# syntax=docker/dockerfile:1.7-labs
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat
COPY package.json yarn.lock turbo.json tsconfig.json ./
COPY patches ./patches
COPY --parents packages/*/package.json ./
COPY --parents apps/console/package.json ./
RUN yarn install --frozen-lockfile --production=false --ignore-scripts && yarn patch-package && yarn cache clean
COPY packages ./packages
COPY apps/console ./apps/console
COPY apps/admin/public/fonts/preview ./apps/console/font-previews
COPY docs/content ./docs/content
RUN yarn workspace @hacado/i18n generate-locales && yarn workspace @hacado/ai-tools generate-docs-corpus && yarn workspace @hacado/console lint && yarn workspace @hacado/console build
WORKDIR /app/apps/console
EXPOSE 3010
CMD ["../../node_modules/.bin/next", "start", "--hostname", "0.0.0.0", "--port", "3010"]
