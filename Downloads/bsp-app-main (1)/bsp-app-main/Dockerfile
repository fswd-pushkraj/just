# ------------------------------------------------------------
# Multi-stage production Dockerfile for the BSP Polytechnic
# Academic Portal (React + Express + MongoDB + Redis + S3)
# ------------------------------------------------------------

# ---------- Build stage ----------
FROM node:20-alpine AS builder

WORKDIR /app

# Install ALL dependencies (including dev) needed for Vite build
COPY package.json package-lock.json bun.lock* ./
RUN npm ci

# Copy source and build the Vite client bundle
COPY . .
ENV NODE_ENV=production
RUN npm run build

# ---------- Run stage ----------
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Only runtime dependencies are needed
COPY package.json package-lock.json bun.lock* ./
RUN npm ci --omit=dev

# Copy built assets from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/db ./db
COPY --from=builder /app/server ./server
COPY --from=builder /app/utils ./utils
COPY --from=builder /app/components ./components
COPY --from=builder /app/types.ts ./types.ts
COPY --from=builder /app/constants.ts ./constants.ts
COPY --from=builder /app/index.css ./index.css
COPY --from=builder /app/index.html ./index.html
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/vite.config.ts ./vite.config.ts

EXPOSE 3000

# Health check: app + Redis readiness
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:${PORT}/health || exit 1

# Use the production start script (tsx runs server.ts with graceful shutdown)
CMD ["npm", "start"]
