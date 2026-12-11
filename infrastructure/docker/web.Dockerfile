FROM node:20-alpine AS base
WORKDIR /app
COPY . .
RUN corepack enable && pnpm install --frozen-lockfile || true
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["pnpm", "dev"]
