# Build stage: compile TypeScript with the dev tools, which stay out of the final image.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# The SQLite file lives in /data, which compose mounts as a volume so approvals and audit survive restarts.
RUN mkdir -p /data && chown node:node /data
ENV FLAGBOT_DATABASE_PATH=/data/flagbot.sqlite
USER node
# 3978: Teams endpoint /api/messages. 3979: Flagsmith webhooks at /webhooks/flagsmith.
EXPOSE 3978 3979
CMD ["node", "dist/app.js"]
