// 登入相關路由:LINE 身分驗證、查目前登入者、登出。
import db from '../db.js';
import { getUserId, setUserCookie, clearUserCookie } from '../session.js';

export default async function authRoutes(fastify) {
  const upsertUser = db.prepare(`
    INSERT INTO users (line_user_id, display_name)
    VALUES (@id, @name)
    ON CONFLICT(line_user_id) DO UPDATE SET
      display_name = excluded.display_name,
      updated_at   = datetime('now')
  `);

  // 前端把 LINE id token 送來,後端向 LINE 驗證後才相信身分。
  fastify.post('/api/auth/line', async (req, reply) => {
    let lineUserId, name;

    // 開發模式:允許假登入,方便本機測試(正式上線請把 DEV_FAKE_LOGIN 關掉)
    if (process.env.DEV_FAKE_LOGIN === '1' && req.body?.devUserId) {
      lineUserId = req.body.devUserId;
      name = req.body.devName || '測試使用者';
    } else {
      const idToken = req.body?.idToken;
      if (!idToken) return reply.code(400).send({ error: 'missing idToken' });

      // 向 LINE 官方端點驗證 token 真偽,並確認是發給「你這個 channel」的
      const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          id_token: idToken,
          client_id: process.env.LINE_CHANNEL_ID || '',
        }),
      });
      if (!res.ok) return reply.code(401).send({ error: 'invalid token' });

      const payload = await res.json();
      lineUserId = payload.sub;   // ← 唯一可信的身分
      name = payload.name;
    }

    upsertUser.run({ id: lineUserId, name });
    setUserCookie(reply, lineUserId);
    return { ok: true, userId: lineUserId, name };
  });

  // 目前登入者(靠 cookie)
  fastify.get('/api/me', async (req, reply) => {
    const uid = getUserId(req);
    if (!uid) return reply.code(401).send({ error: 'not logged in' });
    const user = db
      .prepare('SELECT line_user_id, display_name FROM users WHERE line_user_id = ?')
      .get(uid);
    // cookie 指向的使用者已不存在(例如資料庫重置)→ 清掉失效 cookie,當未登入
    if (!user) {
      clearUserCookie(reply);
      return reply.code(401).send({ error: 'not logged in' });
    }
    return { user };
  });

  fastify.post('/api/auth/logout', async (req, reply) => {
    clearUserCookie(reply);
    return { ok: true };
  });
}
