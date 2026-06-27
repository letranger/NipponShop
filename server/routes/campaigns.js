// 檔期相關路由:目前進行中的檔期 + 其商品。
import db from '../db.js';

export default async function campaignRoutes(fastify) {
  // 目前開團中的檔期(取最新一個 status='open')
  fastify.get('/api/campaigns/current', async () => {
    const campaign = db
      .prepare(`SELECT * FROM campaigns WHERE status = 'open' ORDER BY open_at DESC LIMIT 1`)
      .get();

    if (!campaign) return { campaign: null, products: [] };

    const products = db
      .prepare(
        `SELECT id, name, description, image_url, price, stock_limit
           FROM products
          WHERE campaign_id = ? AND is_active = 1
          ORDER BY sort_order, id`
      )
      .all(campaign.id);

    return { campaign, products };
  });

  // 下期商品預告(最新的 draft 檔期,僅展示)
  fastify.get('/api/campaigns/preview', async () => {
    const campaign = db
      .prepare(`SELECT * FROM campaigns WHERE status = 'draft' ORDER BY id DESC LIMIT 1`)
      .get();
    if (!campaign) return { campaign: null, products: [] };

    const products = db
      .prepare(
        `SELECT id, name, description, image_url, price
           FROM products
          WHERE campaign_id = ? AND is_active = 1
          ORDER BY sort_order, id`
      )
      .all(campaign.id);

    return { campaign, products };
  });
}
