# Ortak Node.js ve workspace altyapısı.
FROM node:24-bookworm-slim AS base

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json


# Stage 1: Backend kaynak kodunun derlenmesi.
FROM base AS builder

RUN npm ci --workspace=apps/backend --include-workspace-root=false --include=dev

COPY apps/backend/ ./apps/backend/

RUN npm run build:backend

RUN test -f apps/backend/dist/main.js
RUN test -f apps/backend/dist/database/data-source.js


# Stage 2: Production bağımlılıklarının kurulması.
FROM base AS production-dependencies

ENV NODE_ENV=production

RUN npm ci --workspace=apps/backend --include-workspace-root=false --omit=dev


# Stage 3: Production çalışma ortamı.
FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=3000

WORKDIR /app

COPY --from=production-dependencies /app/ /app/

COPY --from=builder /app/apps/backend/dist ./apps/backend/dist

# CSV dosyaları için yazılabilir depolama alanı.
RUN mkdir -p /app/uploads \
    && chown node:node /app/uploads

WORKDIR /app/apps/backend

# Uygulama root yetkileriyle çalışmaz.
USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]
