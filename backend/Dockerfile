# Toplulukça backend imajı (plan Aşama 0). Derleme ve çalışma iki ayrı aşamada:
# son imajda yalnızca derlenmiş kod ve çalışma bağımlılıkları bulunur.

FROM node:22-alpine AS build
WORKDIR /app

# Önce yalnızca paket dosyaları: kod değişse de bağımlılık katmanı önbellekten gelir.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# Uygulama root olarak çalışmaz.
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/v1/health" > /dev/null || exit 1

# Migration'lar bilinçli olarak burada çalıştırılmaz; canlıda ayrı bir adımdır:
#   node node_modules/typeorm/cli.js -d dist/database/data-source.js migration:run
CMD ["node", "dist/main.js"]
