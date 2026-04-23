FROM node:20-alpine AS base
WORKDIR /workspace

# Backend dependencies
FROM base AS backend-deps
WORKDIR /workspace/backend
COPY backend/package.json backend/package-lock.json* ./
RUN npm ci

# Backend build
FROM base AS backend-builder
WORKDIR /workspace/backend
COPY --from=backend-deps /workspace/backend/node_modules ./node_modules
COPY backend ./
RUN npm run build

# Admin-UI dependencies
FROM base AS admin-deps
WORKDIR /workspace/admin-ui
COPY admin-ui/package.json admin-ui/package-lock.json* ./
RUN npm ci

# Admin-UI build (outputs into backend/public/admin)
FROM base AS admin-builder
WORKDIR /workspace/admin-ui
COPY --from=admin-deps /workspace/admin-ui/node_modules ./node_modules
COPY admin-ui ./
COPY backend /workspace/backend
RUN npm run build

# Production image
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY backend/package.json backend/package-lock.json* ./
RUN npm ci --omit=dev

COPY --from=backend-builder /workspace/backend/dist ./dist
COPY --from=admin-builder /workspace/backend/public/admin ./public/admin

EXPOSE 3000
CMD ["node", "dist/index.js"]
