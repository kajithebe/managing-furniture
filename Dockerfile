# Managing Furniture: one image with the API and the built screens (02 › Deployment).
# The same image runs on the Render demo and at Metropolia; only environment variables differ.

# --- 1. Build the React client ---
FROM node:24-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# --- 2. The server, with the built client next to it ---
FROM node:24-slim
# Prisma's migration engine needs OpenSSL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
WORKDIR /app/server

# Production packages only (prisma is one: it runs the migrations on start).
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

COPY server/ ./
# Generating the Prisma client needs no database; the URL only has to look valid.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build node_modules/.bin/prisma generate

# Express serves this folder (server/src/app.js › client/dist).
COPY --from=client /app/client/dist /app/client/dist

# Do not run as root.
USER node
EXPOSE 3000

# Docker marks the container unhealthy when GET /api/health stops answering.
# The image has no curl, so Node's own fetch makes the request.
# start-period: the migrations and seed run first on every start.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "scripts/start.sh"]
