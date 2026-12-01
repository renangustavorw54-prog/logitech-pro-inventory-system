# ---------- Build ----------
FROM node:22-alpine AS builder
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# ---------- Runtime ----------
FROM node:22-alpine
RUN corepack enable
WORKDIR /app
ENV NODE_ENV=production

# Dependências de produção + artefatos compilados (servidor e frontend em dist/)
COPY --from=builder /app/package.json /app/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/drizzle ./drizzle

EXPOSE 3000

# Aplica as migrações antes de subir o servidor.
# O seed do administrador é feito pelo próprio servidor no boot.
CMD ["sh", "-c", "node dist/migrate.js && node dist/index.js"]
