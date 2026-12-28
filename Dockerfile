# CourtFlex frontend image.
#
# The site is a static SPA build, so the image is built in two stages: Node
# compiles apps/player/dist (player, owner, staff, admin), then nginx serves it.
# Production runs no Node process — the container only serves files and proxies
# /api, /sanctum and /storage to the backend on the same origin.

FROM node:22-bookworm-slim AS build

ENV NODE_OPTIONS=--max-old-space-size=3072

RUN npm install -g pnpm@9.15.9

WORKDIR /app

# Manifests first so the dependency layer survives source-only changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/player/package.json apps/player/
COPY apps/portal/package.json apps/portal/
COPY apps/admin/package.json apps/admin/
COPY packages/api/package.json packages/api/
COPY packages/ui/package.json packages/ui/
COPY packages/features/package.json packages/features/
COPY packages/mocks/package.json packages/mocks/

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM nginx:1.29-alpine AS runtime

COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY deploy/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/apps/player/dist /usr/share/nginx/html

EXPOSE 80
