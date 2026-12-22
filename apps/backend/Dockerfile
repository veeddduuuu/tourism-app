FROM node:22-alpine AS builder
WORKDIR /app

# Copy monorepo configuration
COPY package*.json ./
COPY packages/shared ./packages/shared
COPY apps/backend ./apps/backend

# Install dependencies and build
RUN npm ci && npm run build -w backend && mkdir -p /app/apps/backend/node_modules

FROM node:22-alpine AS runner
WORKDIR /app

# Copy built artifacts and dependencies
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/assets/garments ./packages/shared/assets/garments
COPY --from=builder /app/apps/backend/package.json ./apps/backend/
COPY --from=builder /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist
COPY --from=builder /app/apps/backend/content ./apps/backend/content

WORKDIR /app/apps/backend
EXPOSE 3000

CMD ["npm", "start"]
