// 訂單相關路由:建立訂單、我的訂單、回報匯款。
import db from '../db.js';
import { getUserId } from '../session.js';

// 國內出貨運費規則:依取貨方式收費,商品小計滿額免運
function calcShipping(method, subtotal) {
  const home = Number(process.env.SHIP_FEE_HOME || 120);
  const cvs = Number(process.env.SHIP_FEE_CVS || 60);
  const pickup = Number(process.env.SHIP_FEE_PICKUP || 0);
  const free = Number(process.env.FREE_SHIP_THRESHOLD || 2000);
  if (subtotal >= free) return 0;
  if (method === '超商取貨') return cvs;
  if (method === '面交') return pickup;
  return home; // 預設宅配
}

function paymentInfo() {
  return {
    bank: process.env.PAYMENT_BANK || '(請於 .env 設定 PAYMENT_BANK)',
    account: process.env.PAYMENT_ACCOUNT || '0000-0000-0000-0000',
    name: process.env.PAYMENT_NAME || '(收款人姓名)',
  };
}

// 產生人類可讀單號:YYYYMMDD-NNN(當日流水號)
function genOrderNo(ymd) {
  const { n } = db
    .prepare(`SELECT COUNT(*) AS n FROM orders WHERE order_no LIKE ?`)
    .get(ymd + '-%');
  return `${ymd}-${String(n + 1).padStart(3, '0')}`;
}

export default async function orderRoutes(fastify) {
  // 建立訂單
  fastify.post('/api/orders', async (req, reply) => {
    const uid = getUserId(req);
    if (!uid) return reply.code(401).send({ error: 'not logged in' });

    const { campaignId, items, recipient, customerNote } = req.body || {};
    if (!campaignId || !Array.isArray(items) || items.length === 0)
      return reply.code(400).send({ error: 'empty order' });
    if (!recipient?.name || !recipient?.phone)
      return reply.code(400).send({ error: 'missing recipient' });

    // 檔期必須開團中
    const campaign = db
      .prepare(`SELECT * FROM campaigns WHERE id = ? AND status = 'open'`)
      .get(campaignId);
    if (!campaign) return reply.code(400).send({ error: 'campaign not open' });

    // ⚠️ 後端自己查商品與價格,絕不信任前端送來的金額
    const getProduct = db.prepare(
      `SELECT * FROM products WHERE id = ? AND campaign_id = ? AND is_active = 1`
    );
    const lineItems = [];
    for (const it of items) {
      const qty = Number(it.quantity);
      if (!Number.isInteger(qty) || qty < 1) continue;
      const p = getProduct.get(it.productId, campaignId);
      if (!p) return reply.code(400).send({ error: `invalid product ${it.productId}` });
      lineItems.push({ p, qty, subtotal: p.price * qty });
    }
    if (lineItems.length === 0) return reply.code(400).send({ error: 'no valid items' });

    const subtotal = lineItems.reduce((s, li) => s + li.subtotal, 0);
    const shipping = calcShipping(recipient.shipMethod, subtotal);
    const total = subtotal + shipping;

    const now = new Date();
    const ymd =
      `${now.getFullYear()}` +
      `${String(now.getMonth() + 1).padStart(2, '0')}` +
      `${String(now.getDate()).padStart(2, '0')}`;

    // 一個交易內:建單 + 寫品項 + 記第一筆狀態歷史
    const createOrder = db.transaction(() => {
      const orderNo = genOrderNo(ymd);
      const res = db
        .prepare(
          `INSERT INTO orders
             (order_no, line_user_id, campaign_id, status, subtotal, shipping_fee, total,
              recipient_name, recipient_phone, ship_method, ship_address, customer_note)
           VALUES
             (@order_no, @uid, @cid, 'pending_payment', @subtotal, @shipping, @total,
              @rname, @rphone, @smethod, @saddr, @note)`
        )
        .run({
          order_no: orderNo,
          uid,
          cid: campaignId,
          subtotal,
          shipping,
          total,
          rname: recipient.name,
          rphone: recipient.phone,
          smethod: recipient.shipMethod || null,
          saddr: recipient.address || null,
          note: customerNote || null,
        });
      const orderId = res.lastInsertRowid;

      const insItem = db.prepare(
        `INSERT INTO order_items
           (order_id, product_id, product_name, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const li of lineItems)
        insItem.run(orderId, li.p.id, li.p.name, li.p.price, li.qty, li.subtotal);

      db.prepare(
        `INSERT INTO order_status_history (order_id, from_status, to_status, note, created_by)
         VALUES (?, NULL, 'pending_payment', '建立訂單', 'customer')`
      ).run(orderId);

      return orderNo;
    });

    const orderNo = createOrder();
    return { ok: true, orderNo, subtotal, shipping, total, payment: paymentInfo() };
  });

  // 我的訂單(含品項)
  fastify.get('/api/me/orders', async (req, reply) => {
    const uid = getUserId(req);
    if (!uid) return reply.code(401).send({ error: 'not logged in' });

    const orders = db
      .prepare(`SELECT * FROM orders WHERE line_user_id = ? ORDER BY id DESC`)
      .all(uid);
    const getItems = db.prepare(
      `SELECT product_name, unit_price, quantity, subtotal, item_status
         FROM order_items WHERE order_id = ?`
    );
    for (const o of orders) o.items = getItems.all(o.id);

    return { orders, payment: paymentInfo() };
  });

  // 客人回報匯款後五碼:待付款 → 待確認
  fastify.post('/api/orders/:orderNo/report-payment', async (req, reply) => {
    const uid = getUserId(req);
    if (!uid) return reply.code(401).send({ error: 'not logged in' });

    const last5 = String(req.body?.last5 || '').trim();
    if (!/^\d{5}$/.test(last5))
      return reply.code(400).send({ error: 'last5 must be 5 digits' });

    const order = db
      .prepare(`SELECT * FROM orders WHERE order_no = ? AND line_user_id = ?`)
      .get(req.params.orderNo, uid);
    if (!order) return reply.code(404).send({ error: 'not found' });
    if (order.status !== 'pending_payment')
      return reply.code(400).send({ error: 'not in pending_payment' });

    const report = db.transaction(() => {
      db.prepare(
        `UPDATE orders SET status='payment_reported', payment_last5=?, updated_at=datetime('now')
          WHERE id=?`
      ).run(last5, order.id);
      db.prepare(
        `INSERT INTO order_status_history (order_id, from_status, to_status, note, created_by)
         VALUES (?, 'pending_payment', 'payment_reported', '客人回報匯款後五碼', 'customer')`
      ).run(order.id);
    });
    report();

    return { ok: true };
  });
}
