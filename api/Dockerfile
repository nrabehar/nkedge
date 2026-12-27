ARG NODE_IMAGE=node:26-alpine3.24

FROM ${NODE_IMAGE} AS base
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1

FROM base AS script
WORKDIR /packages/script
COPY packages/script/package.json packages/script/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked npm ci --no-audit
COPY packages/script ./
RUN npm run build:lib

FROM base AS script-package
COPY --from=script /packages/script/package.json /packages/script/package.json
COPY --from=script /packages/script/dist/lib /packages/script/dist/lib
COPY --from=script /packages/script/dist/types /packages/script/dist/types

FROM script-package AS deps
WORKDIR /app
COPY api/package.json api/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked npm ci --no-audit

FROM deps AS development
ENV NODE_ENV=development
COPY api ./
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate
EXPOSE 3000 9229
CMD ["npm", "run", "start:dev"]

FROM deps AS build
COPY api ./
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate \
 && npm run build -- --type-check

FROM script-package AS prod-deps
WORKDIR /app
COPY api/package.json api/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked npm ci --omit=dev --ignore-scripts --no-audit \
 && find node_modules/@prisma/client/runtime -type f \
      \( -name '*sqlserver*' -o -name '*mysql*' -o -name '*sqlite*' -o -name '*cockroachdb*' \) -delete

FROM build AS migrator
ENV NODE_ENV=production
USER node
CMD ["npx", "--no-install", "prisma", "migrate", "deploy"]

FROM ${NODE_IMAGE} AS production
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app
RUN apk add --no-cache tini \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY --from=script-package /packages/script /packages/script
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY api/package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/health/live || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "--enable-source-maps", "dist/main.js"]
