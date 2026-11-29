# Alfred — voice-first Feynman study companion
# Runs the built Cloudflare Worker locally with Wrangler (workerd + local D1/SQLite).
FROM node:22-bookworm-slim

WORKDIR /app
ENV CI=1 \
    WRANGLER_SEND_METRICS=false \
    HOST=0.0.0.0 \
    PORT=3000

# workerd needs CA certificates for outbound HTTPS to OpenAI / Sarvam.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["node", "scripts/serve.mjs"]
