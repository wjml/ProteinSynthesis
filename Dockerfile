# syntax=docker/dockerfile:1
# ProteinSynthesis 3.0 — Imagem Docker Multi-Stage Portável (Node 24 Alpine, dist/ compilado, usuário não-root)

FROM node:24-alpine AS builder
WORKDIR /app
ARG OBFUSCATE_LEVEL=standard
ARG BUILD_DOMAIN_LOCK=""
ENV OBFUSCATE_LEVEL=${OBFUSCATE_LEVEL} \
    BUILD_DOMAIN_LOCK=${BUILD_DOMAIN_LOCK}
COPY package.json package-lock.json ./
RUN npm ci
COPY beta.html index.html manifest.json sw.js ./
COPY assets ./assets
COPY scripts ./scripts
COPY src ./src
RUN npm run build

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    SERVE_DIST=true \
    TRUST_PROXY=2 \
    SESSION_BIND_IP=false \
    SESSION_TOKEN_TTL_SEC=3600 \
    KEEP_ALIVE_TIMEOUT_MS=120000 \
    HEADERS_TIMEOUT_MS=121000 \
    HOST=0.0.0.0 \
    PORT=8080

RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/data && chown -R appuser:appgroup /app

COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/dist ./dist
COPY --chown=appuser:appgroup package.json server.js index.html ./
COPY --chown=appuser:appgroup src ./src

USER appuser
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server/cluster.js"]
