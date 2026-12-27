ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV CI=true NUXT_TELEMETRY_DISABLED=1 npm_config_store_dir=/home/node/.pnpm-store
RUN npm install --global pnpm@9.15.9
WORKDIR /app
RUN chown node:node /app
USER node

FROM base AS packages
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM packages AS development
RUN mkdir -p .nuxt
EXPOSE 3000
CMD ["sh", "docker/start-app.sh"]

FROM packages AS build
ARG NUXT_PUBLIC_SUPABASE_URL NUXT_PUBLIC_SUPABASE_ANON_KEY
ENV NUXT_PUBLIC_SUPABASE_URL=${NUXT_PUBLIC_SUPABASE_URL} NUXT_PUBLIC_SUPABASE_ANON_KEY=${NUXT_PUBLIC_SUPABASE_ANON_KEY}
COPY --chown=node:node . .
RUN pnpm exec nuxt generate

FROM node:${NODE_VERSION}-alpine AS site
ENV HOST=0.0.0.0
WORKDIR /site
COPY scripts/serve-with-headers.mjs ./
COPY --from=build /app/.output/public ./public
USER node
EXPOSE 4173
CMD ["node", "serve-with-headers.mjs", "public", "4173"]

FROM mcr.microsoft.com/playwright:v1.66.1-noble AS tests
ENV CI=true NUXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@9.15.9
WORKDIR /app
COPY --from=build /app ./
RUN git init --quiet && git add --all
CMD ["sh", "docker/run-tests.sh"]
