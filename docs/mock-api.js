/* ============================================================
 * NipponShop — 純前端 DEMO 用的假後端
 * 攔截 app.js 對 /api/* 的 fetch，回傳與真實後端相同格式的假資料。
 * 訂單與登入狀態存在 localStorage，純展示用，不會送到任何伺服器。
 * 真正的後端在 server/（Fastify + SQLite），這支只在 GitHub Pages DEMO 用。
 * ========================================================== */
(() => {
  'use strict';

  const LS_ORDERS = 'demo_orders';
  const LS_AUTH = 'demo_auth';

  // ---- 設定（對應 server/app.js 的 /api/config）----
  const CONFIG = {
    liffId: '',        // 空 → app.js 走 devMode 假登入路徑
    devMode: true,
    shipping: { home: 120, cvs: 60, pickup: 0, freeThreshold: 2000 },
  };

  // ---- 匯款資訊（DEMO 假資料）----
  const PAYMENT = { bank: '示範銀行 國泰世華 (013)', account: '1234-5678-9012-3456', name: 'NipponShop 示範帳戶' };

  // ---- 本期檔期 + 商品（取自 server/seed.js）----
  const CAMPAIGN = {
    id: 1,
    title: '日本人氣精選 第一團',
    description: '試水溫首團，精選日本話題商品。期末截單後統一向日本採購，海運回台後分批出貨。',
  };
  const PRODUCTS = [
    { id: 1, name: '明星同款 果凍鉑金包 Jelly Firkin', description: '半透明霧面果凍材質手袋，精品 TPU 等級，版型同 35 Birkin（35×25×15cm），可手提或肩背，四色可選。', image_url: 'https://lh3.googleusercontent.com/9TOkv9ife-4SLPCgjzsymGXTizaj8JkDrzZCmDsuF0vYbcdzFEu75XkcSEWcKkJc23bLI_woOR1P-5q4dRdz_KjQWLsqdvrtIOVLM0iQA0jmvg=s475', price: 3990 },
    { id: 2, name: '迪士尼 星空史迪奇 周邊', description: '日本/上海迪士尼「星夢史迪奇」系列，玩偶、吊飾、保溫杯、化妝包等，日本版眼睛採真珍珠裝飾。', image_url: 'https://lh3.googleusercontent.com/5ElCTaQDxOV0tLahLmL0jcyAAyaNSnnH9i1y1wzziFu8-A9CraGuqMmdMGQCchgZKXXlCrHxqLvOobpKNCF2cFkPD57oKsenx5gMo2UIN1JYOUs=s475', price: 690 },
    { id: 3, name: '日本郵票套票 浮世繪・鬼滅・三麗鷗', description: '日本郵局精美紀念郵票與限量套票，高級印刷，含浮世繪與動漫角色設計，每套貼紙式郵票。', image_url: 'https://lh3.googleusercontent.com/hUakYeO04reHAp1jEhNGFSvVB3UmoKu8vuaC4puoeBLTZIY0Fa5iJFT79bwyGSbZQQiqa9uMdCz8eW_VfAB7uYK9sG_uuJCT4uVPo0OVEYdPZA=s475', price: 290 },
    { id: 4, name: '水堂須佐男神社 御守・御朱印帳', description: '日本水堂須佐男神社直售御守、御朱印與御朱印帳，含貓咪光影櫻花華守、萬葉歌開運透光御守等祈福珍品。', image_url: 'https://lh3.googleusercontent.com/KKbIrpjKcl2HtRhK5I0cYDbalMgHP6yh7GDflm8pd-49uHbNAF73UhDOE6F8wyq_duSW6sJW4yAdEaT_3f_H3MJ6G8E7C_dLfoh04sVmUGKB=s475', price: 480 },
  ];

  // ---- 下期預告（價格 0 → 顯示「敬請期待」）----
  const PREVIEW = [
    { id: 5, name: '富士山櫻花祈福御守', description: '新倉富士淺間神社限定款櫻花吊飾，祈願運勢提升、開運招福。', image_url: 'https://lh3.googleusercontent.com/Z-9Uo9KYMqiqW1DsOg7mqKNKOoVV0-jms9IuO3goZLn-8y61Jy7CEU8K8jEAk9SMODlF69qK77Nnk6zR7okgfVZjWm8xWWk0EkBukpbXG9In_SQ=s475', price: 0 },
    { id: 6, name: '迪士尼 春日米奇米妮好朋友系列', description: '日本迪士尼春季系列，吊飾、購物袋、肩背包、保溫瓶、長巾、餅乾禮盒等多款周邊。', image_url: 'https://lh3.googleusercontent.com/CXuWODQ1TKg-5Ia4d1-0O7mPUij-v2pHwIfa8N6H6DojEupfAUJhwODuS7GWG7sqc6Oc7IClZsL9I8uS7HYh3pvoMkpeN2lNZdSCZUBkR_H_gg=s475', price: 0 },
    { id: 7, name: 'WBC 2026 世界棒球經典賽・大谷翔平周邊', description: '多款日本 WBC 經典賽周邊，含大谷翔平吊飾、棒球帽、紀念球與應援毛巾等絕版品。', image_url: 'https://lh3.googleusercontent.com/zN4cx8AJ2ktb-9N4aQhkWNVqkdfrWzBsHlD_F40V0vpMe1cjpE7oEShbB6zdBATekpCUG-8PRNbxtxKNL-grpZfNqHO4lw787uvrdcpCqBlv=s475', price: 0 },
    { id: 8, name: 'UGG 限定羊咩咩吊飾（3 色）', description: 'UGG 限定款羊咩咩吊飾，拿鐵、奶油白、灰色三色可選。', image_url: 'https://lh3.googleusercontent.com/djUlVMpFyV6ztf3PkZTlock-V574zOhr6zmeRyxRp3ga3HU9mBOWrIdSMaeJPQVoMUqmSrjvlYS68rMNAlgATgCpsNUKRzfPwWJu2A7U-dSQqA=s475', price: 0 },
  ];

  // ---- localStorage 小工具 ----
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  function calcShipping(method, subtotal) {
    const s = CONFIG.shipping;
    if (subtotal >= s.freeThreshold) return 0;
    if (method === '超商取貨') return s.cvs;
    if (method === '面交') return s.pickup;
    return s.home;
  }

  function genOrderNo() {
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const orders = load(LS_ORDERS, []);
    const n = orders.filter((o) => o.order_no.startsWith(ymd)).length + 1;
    return `${ymd}-${String(n).padStart(3, '0')}`;
  }

  // ---- 路由處理：回傳 [status, bodyObject] ----
  function handle(method, path, body) {
    // /api/config
    if (path === '/api/config') return [200, CONFIG];

    // /api/me — 是否已登入
    if (path === '/api/me') {
      const auth = load(LS_AUTH, null);
      return [200, { user: auth ? { display_name: auth.name } : null }];
    }
    // 假登入 / 登出
    if (path === '/api/auth/line') {
      const name = body?.devName || '測試使用者';
      save(LS_AUTH, { name });
      return [200, { ok: true, name }];
    }
    if (path === '/api/auth/logout') { localStorage.removeItem(LS_AUTH); return [200, { ok: true }]; }

    // 檔期商品
    if (path === '/api/campaigns/current') return [200, { campaign: CAMPAIGN, products: PRODUCTS }];
    if (path === '/api/campaigns/preview') return [200, { products: PREVIEW }];

    // 我的訂單
    if (path === '/api/me/orders') return [200, { orders: load(LS_ORDERS, []), payment: PAYMENT }];

    // 建立訂單
    if (path === '/api/orders' && method === 'POST') {
      if (!load(LS_AUTH, null)) return [401, { error: 'not logged in' }];
      const items = (body.items || [])
        .map((it) => {
          const p = PRODUCTS.find((x) => x.id === it.productId);
          const qty = Number(it.quantity);
          if (!p || !Number.isInteger(qty) || qty < 1) return null;
          return { product_name: p.name, unit_price: p.price, quantity: qty, subtotal: p.price * qty };
        })
        .filter(Boolean);
      if (!items.length) return [400, { error: 'no valid items' }];
      const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
      const shipping = calcShipping(body.recipient?.shipMethod, subtotal);
      const total = subtotal + shipping;
      const orderNo = genOrderNo();
      const orders = load(LS_ORDERS, []);
      orders.unshift({ order_no: orderNo, status: 'pending_payment', subtotal, shipping_fee: shipping, total, items });
      save(LS_ORDERS, orders);
      return [200, { ok: true, orderNo, subtotal, shipping, total, payment: PAYMENT }];
    }

    // 回報匯款後五碼
    const m = path.match(/^\/api\/orders\/([^/]+)\/report-payment$/);
    if (m && method === 'POST') {
      const orders = load(LS_ORDERS, []);
      const o = orders.find((x) => x.order_no === decodeURIComponent(m[1]));
      if (!o) return [404, { error: 'not found' }];
      o.status = 'payment_reported';
      save(LS_ORDERS, orders);
      return [200, { ok: true }];
    }

    return [404, { error: 'mock: no route ' + path }];
  }

  // ---- 攔截 fetch ----
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    if (!path.startsWith('/api/')) return realFetch(input, init);

    const method = (init.method || 'GET').toUpperCase();
    let body = null;
    try { body = init.body ? JSON.parse(init.body) : null; } catch { body = null; }

    const [status, data] = handle(method, path, body);
    return Promise.resolve(
      new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
    );
  };

  // ---- 角落 DEMO 標記 ----
  window.addEventListener('DOMContentLoaded', () => {
    const tag = document.createElement('div');
    tag.textContent = 'DEMO · 假資料・不會真的下單';
    tag.style.cssText =
      'position:fixed;left:8px;bottom:8px;z-index:9999;background:rgba(0,0,0,.72);color:#fff;' +
      'font-size:12px;padding:5px 10px;border-radius:999px;pointer-events:none;font-family:system-ui,sans-serif';
    document.body.appendChild(tag);
  });
})();
