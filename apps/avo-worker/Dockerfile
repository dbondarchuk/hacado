# syntax=docker/dockerfile:1.7-labs
FROM node:24-bookworm AS build
WORKDIR /app
COPY package.json yarn.lock ./
COPY --parents apps/avo-worker/package.json packages/*/package.json ./
RUN corepack enable && yarn install --frozen-lockfile --ignore-scripts
COPY apps/avo-worker ./apps/avo-worker
COPY packages ./packages
COPY docs/content ./docs/content
COPY tsconfig.json turbo.json ./
RUN yarn workspace @hacado/i18n generate-locales
RUN yarn turbo run build --filter=@hacado/avo-worker

FROM mcr.microsoft.com/playwright:v1.58.0-noble
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/apps/avo-worker/dist ./dist
COPY --from=build /app/node_modules/playwright ./node_modules/playwright
COPY --from=build /app/node_modules/playwright-core ./node_modules/playwright-core
COPY --from=build /app/node_modules/sharp ./node_modules/sharp
COPY --from=build /app/node_modules/@img ./node_modules/@img
COPY --from=build /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=build /app/node_modules/semver ./node_modules/semver
USER pwuser
EXPOSE 5558
CMD ["node", "dist/index.js"]
