FROM node:24.22.1-bookworm-slim AS build
WORKDIR /vault
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/db/package.json packages/db/
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm build

FROM node:24.22.1-bookworm-slim AS api
WORKDIR /vault
COPY --from=build /vault /vault
RUN mkdir /vault/data && chown node:node /vault/data
USER node
ENV BIND_HOST=0.0.0.0
CMD ["node","apps/api/src/main.ts"]

FROM caddy:2-alpine AS proxy
COPY infra/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /vault/apps/web/dist /srv
RUN chown -R 1000:1000 /data /config
USER 1000:1000
