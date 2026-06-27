// NipponShop 伺服器進入點:Fastify + 靜態頁 + API 路由。
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyCookie from '@fastify/cookie';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import './db.js'; // 載入即建表
import authRoutes from './routes/auth.js';
import campaignRoutes from './routes/campaigns.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fastify = Fastify({ logger: true });

// cookie(含簽章密鑰,用來保護登入 cookie)
await fastify.register(fastifyCookie, {
  secret: process.env.COOKIE_SECRET || 'dev-secret-change-me',
});

// 靜態前端(public/ 下的 LIFF 頁面)
await fastify.register(fastifyStatic, {
  root: join(__dirname, '..', 'public'),
  prefix: '/',
});

// 前端啟動時讀的設定(LIFF ID、是否開發模式)
fastify.get('/api/config', async () => ({
  liffId: process.env.LIFF_ID || '',
  devMode: process.env.DEV_FAKE_LOGIN === '1',
  shipping: {
    home: Number(process.env.SHIP_FEE_HOME || 120),
    cvs: Number(process.env.SHIP_FEE_CVS || 60),
    pickup: Number(process.env.SHIP_FEE_PICKUP || 0),
    freeThreshold: Number(process.env.FREE_SHIP_THRESHOLD || 2000),
  },
}));

await fastify.register(authRoutes);
await fastify.register(campaignRoutes);
await fastify.register(orderRoutes);
await fastify.register(adminRoutes);

const port = Number(process.env.PORT || 3000);
fastify.listen({ port, host: '0.0.0.0' }).catch((err) => {
  fastify.log.error(err);
  process.exit(1);
});
