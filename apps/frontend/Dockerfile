FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
COPY packages/shared ./packages/shared
COPY apps/frontend/package.json ./apps/frontend/

RUN npm ci && mkdir -p /app/apps/frontend/node_modules

COPY apps/frontend ./apps/frontend

WORKDIR /app/apps/frontend

EXPOSE 8081

CMD ["npm", "start"]