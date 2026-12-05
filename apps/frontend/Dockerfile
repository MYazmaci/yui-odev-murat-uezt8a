# Stage 1: React uygulamasının derlenmesi.
FROM node:24-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json

RUN npm ci --workspace=apps/frontend --include-workspace-root=false --include=dev

COPY apps/frontend/ ./apps/frontend/

RUN npm run build:frontend

RUN test -f apps/frontend/dist/index.html


# Stage 2: Derlenmiş uygulamanın yayınlanması.
FROM nginx:stable-alpine AS runtime

COPY --from=builder /app/apps/frontend/dist/ /usr/share/nginx/html/

COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
