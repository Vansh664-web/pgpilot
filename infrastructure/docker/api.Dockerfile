FROM node:20-alpine
WORKDIR /app
COPY . .
RUN corepack enable && pnpm install --frozen-lockfile || true
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["pnpm", "dev"]
