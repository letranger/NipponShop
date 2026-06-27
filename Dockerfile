# NipponShop — Node + Fastify + SQLite
FROM node:22-slim

# better-sqlite3 原生模組:有預編譯包通常免編譯,保留建置工具以防回退編譯
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 先裝相依(利用 layer cache)
COPY package*.json ./
RUN npm install --omit=dev

# 再複製程式
COPY . .

ENV NODE_ENV=production
EXPOSE 3000

# 環境變數由 docker-compose 的 env_file 注入,故直接啟動
CMD ["node", "server/app.js"]
