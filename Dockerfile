# Build giao diện rồi chạy server Express ở chế độ production (tsx chạy thẳng TypeScript).
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server.ts tsconfig.json ./
COPY server ./server
COPY src ./src
COPY plugins ./plugins
COPY scripts ./scripts
# Dữ liệu (SQLite, khóa, token) nằm trong /app/.data: luôn gắn volume vào đây.
VOLUME ["/app/.data"]
EXPOSE 3000
CMD ["npx", "tsx", "server.ts"]
