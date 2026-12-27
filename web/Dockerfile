# Toplulukça web imajı. Derleme ve çalışma iki ayrı aşamada: son imajda yalnızca derlenmiş
# site ve çalışma bağımlılıkları bulunur.

FROM node:22-alpine AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# Önce yalnızca paket dosyaları: kod değişse de bağımlılık katmanı önbellekten gelir.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Backend'in adresi derlemede sabitlenir (next.config.ts); değişirse imaj yeniden derlenir.
ARG API_ORIGIN=http://localhost:3000
RUN API_ORIGIN="$API_ORIGIN" npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3001
WORKDIR /app

COPY --from=build --chown=node:node /app/package.json /app/next.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next

# Uygulama root olarak çalışmaz.
USER node
EXPOSE 3001

HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/giris" > /dev/null || exit 1

CMD ["node", "node_modules/next/dist/bin/next", "start"]
