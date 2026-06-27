// 後台管理 API:登入、訂單管理(推進狀態)、檔期與商品管理。
// 全部(除了 login)都要管理者 cookie。
import db from '../db.js';
import { setAdminCookie, isAdmin, clearAdminCookie } from '../session.js';

// 允許的訂單狀態轉移(管理者操作)
const TRANSITIONS = {
  pending_payment: ['paid', 'cancelled'],
  payment_reported: ['paid', 'pending_payment', 'cancelled'],
  paid: ['ordered', 'refunding', 'cancelled'],
  ordered: ['arrived', 'refunding'],
  arrived: ['shipped', 'refunding'],
  shipped: ['completed'],
  refunding: ['refunded'],
  completed: [],
  cancelled: [],
  refunded: [],
};

export default async function adminRoutes(fastify) {
  // 這個 plugin 內所有路由(login 除外)都需要管理者身分
  fastify.addHook('preHandler', async (req, reply) => {
    if (req.routeOptions?.url === '/api/admin/login') return;
    if (!isAdmin(req)) return reply.code(401).send({ error: 'unauthorized' });
  });

  // --- 登入 / 登出 / 身分 ---
  fastify.post('/api/admin/login', async (req, reply) => {
    const password = req.body?.password || '';
    const expected = process.env.ADMIN_PASSWORD || '';
    if (!expected || password !== expected)
      return reply.code(401).send({ error: 'wrong password' });
    setAdminCookie(reply);
    return { ok: true };
  });

  fastify.post('/api/admin/logout', async (req, reply) => {
    clearAdminCookie(reply);
    return { ok: true };
  });

  fastify.get('/api/admin/me', async () => ({ admin: true }));

  // --- 訂單 ---
  fastify.get('/api/admin/orders', async (req) => {
    const status = req.query?.status;
    const rows = status
      ? db.prepare(`SELECT * FROM orders WHERE status = ? ORDER BY id DESC`).all(status)
      : db.prepare(`SELECT * FROM orders ORDER BY id DESC`).all();
    const getItems = db.prepare(
      `SELECT product_name, unit_price, quantity, subtotal, item_status
         FROM order_items WHERE order_id = ?`
    );
    for (const o of rows) o.items = getItems.all(o.id);
    return { orders: rows };
  });

  // 推進訂單狀態
  fastify.post('/api/admin/orders/:orderNo/status', async (req, reply) => {
    const { to, note, trackingNo } = req.body || {};
    const order = db.prepare(`SELECT * FROM orders WHERE order_no = ?`).get(req.params.orderNo);
    if (!order) return reply.code(404).send({ error: 'not found' });

    const allowed = TRANSITIONS[order.status] || [];
    if (!allowed.includes(to))
      return reply.code(400).send({ error: `不可從 ${order.status} 轉到 ${to}` });

    // 出貨必須有單號
    const tn = (trackingNo || order.tracking_no || '').trim();
    if (to === 'shipped' && !tn)
      return reply.code(400).send({ error: '出貨需填寫物流單號' });

    const apply = db.transaction(() => {
      const sets = [`status = @to`, `updated_at = datetime('now')`];
      const params = { to, id: order.id };
      if (to === 'paid') sets.push(`paid_at = datetime('now')`);
      if (to === 'shipped') {
        sets.push(`tracking_no = @tn`, `shipped_at = datetime('now')`);
        params.tn = tn;
      }
      db.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id = @id`).run(params);
      db.prepare(
        `INSERT INTO order_status_history (order_id, from_status, to_status, note, created_by)
         VALUES (?, ?, ?, ?, 'admin')`
      ).run(order.id, order.status, to, note || null);
    });
    apply();

    return { ok: true, from: order.status, to };
  });

  // --- 檔期 ---
  fastify.get('/api/admin/campaigns', async () => {
    const campaigns = db.prepare(`SELECT * FROM campaigns ORDER BY id DESC`).all();
    const getProducts = db.prepare(
      `SELECT * FROM products WHERE campaign_id = ? ORDER BY sort_order, id`
    );
    for (const c of campaigns) c.products = getProducts.all(c.id);
    return { campaigns };
  });

  fastify.post('/api/admin/campaigns', async (req, reply) => {
    const { title, description } = req.body || {};
    if (!title?.trim()) return reply.code(400).send({ error: 'title required' });
    const res = db
      .prepare(`INSERT INTO campaigns (title, description, status) VALUES (?, ?, 'draft')`)
      .run(title.trim(), description?.trim() || null);
    return { ok: true, id: res.lastInsertRowid };
  });

  // 變更檔期狀態(開團/截團/...);開團時自動補上 open_at
  fastify.post('/api/admin/campaigns/:id/status', async (req, reply) => {
    const valid = ['draft', 'open', 'closed', 'purchasing', 'shipping', 'done'];
    const { status } = req.body || {};
    if (!valid.includes(status)) return reply.code(400).send({ error: 'invalid status' });
    const c = db.prepare(`SELECT * FROM campaigns WHERE id = ?`).get(req.params.id);
    if (!c) return reply.code(404).send({ error: 'not found' });

    const sets = [`status = @status`, `updated_at = datetime('now')`];
    const params = { status, id: c.id };
    if (status === 'open' && !c.open_at) sets.push(`open_at = datetime('now')`);
    if (status === 'closed' && !c.close_at) sets.push(`close_at = datetime('now')`);
    db.prepare(`UPDATE campaigns SET ${sets.join(', ')} WHERE id = @id`).run(params);
    return { ok: true };
  });

  // --- 商品 ---
  fastify.post('/api/admin/products', async (req, reply) => {
    const { campaignId, name, description, imageUrl, price, stockLimit, sortOrder } = req.body || {};
    if (!campaignId || !name?.trim() || !Number.isInteger(Number(price)))
      return reply.code(400).send({ error: 'campaignId, name, price required' });
    const res = db
      .prepare(
        `INSERT INTO products (campaign_id, name, description, image_url, price, stock_limit, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        campaignId,
        name.trim(),
        description?.trim() || null,
        imageUrl?.trim() || null,
        Number(price),
        stockLimit ? Number(stockLimit) : null,
        sortOrder ? Number(sortOrder) : 0
      );
    return { ok: true, id: res.lastInsertRowid };
  });

  // 下架 / 上架商品
  fastify.post('/api/admin/products/:id/active', async (req, reply) => {
    const active = req.body?.active ? 1 : 0;
    const res = db
      .prepare(`UPDATE products SET is_active = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(active, req.params.id);
    if (res.changes === 0) return reply.code(404).send({ error: 'not found' });
    return { ok: true };
  });
}
