// 前端:登入 → 看檔期(選數量)→ 結帳 → 完成(顯示匯款)→ 我的訂單。
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const STATUS = {
  pending_payment: '待付款',
  payment_reported: '待確認款項',
  paid: '已付款',
  ordered: '已代購',
  arrived: '已到貨',
  shipped: '已出貨',
  completed: '已完成',
  cancelled: '已取消',
  refunding: '退款中',
  refunded: '已退款',
};

const state = {
  campaign: null,
  products: [],
  cart: new Map(), // productId -> qty
  authed: false,
};

let appConfig = null;
let doLogin = null; // 觸發登入的函式(依環境而定)

// ---------- 啟動 ----------
async function main() {
  appConfig = await fetch('/api/config').then((r) => r.json());
  bindStaticUI();

  // 不需登入就能看商品:先把商品顯示出來
  setStatus('');
  await loadCampaign();
  showView('campaign');

  // 登入狀態在背景處理,不阻擋瀏覽
  initAuth().catch((e) => console.error('auth init failed', e));
}

// ---------- 登入 ----------
async function initAuth() {
  if (await tryLoadMe()) return; // 已有 session

  // 開發模式
  if (appConfig.devMode && !appConfig.liffId) {
    doLogin = devLogin;
    showLogin('開發登入(測試帳號)', doLogin);
    return;
  }

  // 正式 LINE
  await liff.init({ liffId: appConfig.liffId });
  if (liff.isLoggedIn()) {
    await syncLine();
    return;
  }
  doLogin = () => liff.login({ redirectUri: location.href });
  if (liff.isInClient()) {
    doLogin(); // LINE App 內自動登入,體驗最順
    return;
  }
  showLogin('使用 LINE 登入', doLogin); // 外部瀏覽器:顯示按鈕但不強制
}

function markAuthed(name) {
  showUser(name);
  state.authed = true;
  $('#orders-btn').hidden = false;
  $('#login-btn').hidden = true;
}

async function tryLoadMe() {
  const res = await fetch('/api/me');
  if (!res.ok) return false;
  const { user } = await res.json();
  if (!user) return false;
  markAuthed(user.display_name);
  return true;
}
async function syncLine() {
  const data = await postJSON('/api/auth/line', { idToken: liff.getIDToken() });
  markAuthed(data.name);
}
async function devLogin() {
  const data = await postJSON('/api/auth/line', { devUserId: 'U_dev_001', devName: '測試使用者' });
  markAuthed(data.name);
}

// ---------- 檔期商品 ----------
async function loadCampaign() {
  const { campaign, products } = await fetch('/api/campaigns/current').then((r) => r.json());
  state.campaign = campaign;
  state.products = products || [];

  if (!campaign) {
    setStatus('目前沒有進行中的檔期 🛒');
    return;
  }
  setStatus('');
  $('#c-title').textContent = campaign.title;
  $('#c-desc').textContent = campaign.description || '';

  const ul = $('#products');
  ul.innerHTML = '';
  actions.clear();
  for (const p of products) ul.appendChild(productRow(p));
  updateCartBar();

  loadPreview();
}

// 下期商品預告:僅展示,不提供加入購物車
async function loadPreview() {
  const wrap = $('#preview-wrap');
  const { products } = await fetch('/api/campaigns/preview').then((r) => r.json());
  if (!products || !products.length) {
    wrap.hidden = true;
    return;
  }
  const ul = $('#preview-products');
  ul.innerHTML = '';
  for (const p of products) ul.appendChild(previewCard(p));
  wrap.hidden = false;
}

function previewCard(p) {
  const li = document.createElement('li');
  li.className = 'card preview';
  li.innerHTML = `
    <div class="card-img">
      ${p.image_url ? `<img src="${p.image_url}" alt="">` : '<span class="ph">🛍️</span>'}
      <span class="next-badge">下期開賣</span>
    </div>
    <div class="card-body">
      <div class="card-name"></div>
      <div class="card-desc muted"></div>
      <div class="card-price coming">敬請期待</div>
    </div>`;
  li.querySelector('.card-name').textContent = p.name;
  li.querySelector('.card-desc').textContent = p.description || '';
  return li;
}

const actions = new Map(); // productId -> 卡片上的操作區元素

function productRow(p) {
  const li = document.createElement('li');
  li.className = 'card';
  li.innerHTML = `
    <div class="card-img">
      ${p.image_url ? `<img src="${p.image_url}" alt="">` : '<span class="ph">🛍️</span>'}
      <div class="card-overlay"><span class="overlay-btn">看商品</span></div>
      <span class="heart">♡ 0</span>
    </div>
    <div class="card-body">
      <div class="card-name"></div>
      <div class="card-price"></div>
      <div class="card-action"></div>
    </div>`;
  li.querySelector('.card-name').textContent = p.name;
  li.querySelector('.card-price').innerHTML =
    `NT$ ${p.price.toLocaleString()}<span class="ship">含運費</span>`;

  // 點圖或標題 → 進商品介紹
  li.querySelector('.card-img').onclick = () => openProduct(p);
  li.querySelector('.card-name').onclick = () => openProduct(p);

  actions.set(p.id, li.querySelector('.card-action'));
  renderCardAction(p.id);
  return li;
}

// 依購物車數量,卡片顯示「加入購物車」按鈕,或「− N +」可調整器
function renderCardAction(id) {
  const box = actions.get(id);
  if (!box) return;
  const qty = state.cart.get(id) || 0;
  box.innerHTML = '';
  if (qty === 0) {
    const btn = document.createElement('button');
    btn.className = 'add-btn';
    btn.textContent = '加入購物車';
    btn.onclick = () => addToCart(id, 1);
    box.appendChild(btn);
  } else {
    box.innerHTML = `
      <div class="stepper sm">
        <button class="step" data-act="dec">−</button>
        <span class="qty">${qty}</span>
        <button class="step" data-act="inc">+</button>
      </div>`;
    box.querySelector('[data-act="inc"]').onclick = () => addToCart(id, +1);
    box.querySelector('[data-act="dec"]').onclick = () => addToCart(id, -1);
  }
}

function addToCart(productId, delta) {
  const next = Math.max(0, (state.cart.get(productId) || 0) + delta);
  if (next === 0) state.cart.delete(productId);
  else state.cart.set(productId, next);
  renderCardAction(productId);
  updateCartBar();
}

// ---------- 商品介紹頁 ----------
let detailProduct = null;
let detailQty = 1;

function openProduct(p) {
  detailProduct = p;
  detailQty = 1;
  $('#d-name').textContent = p.name;
  $('#d-desc').textContent = p.description || '';
  $('#d-price').innerHTML = `NT$ ${p.price.toLocaleString()}<span class="ship">含運費</span>`;
  const img = $('#d-img');
  if (p.image_url) {
    img.src = p.image_url;
    img.style.display = '';
  } else img.style.display = 'none';
  $('#d-qty').textContent = detailQty;
  showView('product');
  window.scrollTo(0, 0);
}

function cartTotal() {
  let sum = 0;
  for (const [id, qty] of state.cart) {
    const p = state.products.find((x) => x.id === id);
    if (p) sum += p.price * qty;
  }
  return sum;
}

function updateCartBar() {
  const bar = $('#cart-bar');
  const total = cartTotal();
  const summaryEl = $('#cart-summary');
  summaryEl.innerHTML = '';
  let count = 0;
  for (const [id, qty] of state.cart) {
    const p = state.products.find((x) => x.id === id);
    if (!p) continue;
    count += qty;
    const line = document.createElement('div');
    line.className = 'cart-line';
    line.textContent = `${p.name}×${qty}`;
    summaryEl.appendChild(line);
  }
  if (count === 0) {
    const line = document.createElement('div');
    line.className = 'cart-line muted';
    line.textContent = '尚未選購商品';
    summaryEl.appendChild(line);
  }
  $('#cart-count').textContent = count;
  $('#cart-total').textContent = `NT$ ${total.toLocaleString()}`;
  $('#checkout-btn').disabled = state.cart.size === 0;
  // 只在商品頁、且購物車有東西時顯示
  const onCampaign = !$('#view-campaign').hidden;
  bar.hidden = !onCampaign || state.cart.size === 0;
}

// ---------- 結帳 ----------
async function goCheckout() {
  // 看商品不用登入,但結帳要
  if (!state.authed) {
    if (doLogin) await doLogin();
    if (!state.authed) return; // 使用者取消,或正在跳轉登入
  }
  renderCheckoutItems();
  showView('checkout');
}

// 可編輯的結帳明細:每項可 ± 數量、移除,金額即時重算
function renderCheckoutItems() {
  const ul = $('#checkout-items');
  const form = $('#checkout-form');
  const clear = $('#clear-cart');
  ul.innerHTML = '';

  if (state.cart.size === 0) {
    ul.innerHTML = '<li class="co-empty muted">購物車是空的,回商品列表加入吧 🛒</li>';
    $('#sum-subtotal').textContent = 'NT$ 0';
    $('#sum-shipping').textContent = '—';
    $('#sum-ship-note').textContent = '';
    $('#checkout-total').textContent = 'NT$ 0';
    form.hidden = true;
    if (clear) clear.hidden = true;
    return;
  }
  form.hidden = false;
  if (clear) clear.hidden = false;

  for (const [id, qty] of state.cart) {
    const p = state.products.find((x) => x.id === id);
    const li = document.createElement('li');
    li.className = 'co-item';
    li.innerHTML = `
      <div class="co-thumb">${p.image_url ? `<img src="${p.image_url}" alt="">` : '🛍️'}</div>
      <span class="co-name"></span>
      <div class="stepper sm">
        <button class="step" data-act="dec">−</button>
        <span class="qty">${qty}</span>
        <button class="step" data-act="inc">+</button>
      </div>
      <span class="co-sub">NT$ ${(p.price * qty).toLocaleString()}</span>
      <button class="co-remove" title="移除此項">✕</button>`;
    li.querySelector('.co-name').textContent = p.name;
    li.querySelector('[data-act="inc"]').onclick = () => { addToCart(id, +1); renderCheckoutItems(); };
    li.querySelector('[data-act="dec"]').onclick = () => { addToCart(id, -1); renderCheckoutItems(); };
    li.querySelector('.co-remove').onclick = () => {
      state.cart.delete(id);
      renderCardAction(id);
      updateCartBar();
      renderCheckoutItems();
    };
    ul.appendChild(li);
  }

  // 運費明細(依取貨方式 + 滿額免運,即時重算)
  const subtotal = cartTotal();
  const method = $('#checkout-form').shipMethod.value;
  const shipping = calcShippingClient(method, subtotal);
  const free = appConfig?.shipping?.freeThreshold || 0;
  $('#sum-subtotal').textContent = `NT$ ${subtotal.toLocaleString()}`;
  $('#sum-shipping').textContent = shipping === 0 ? '免運' : `NT$ ${shipping.toLocaleString()}`;
  let note = '';
  if (shipping > 0 && subtotal < free) note = `差 NT$ ${(free - subtotal).toLocaleString()} 免運`;
  $('#sum-ship-note').textContent = note ? `(${note})` : '';
  $('#checkout-total').textContent = `NT$ ${(subtotal + shipping).toLocaleString()}`;
}

// 與後端同一套規則(僅供前端即時顯示;最終金額仍以後端為準)
function calcShippingClient(method, subtotal) {
  const s = appConfig?.shipping;
  if (!s) return 0;
  if (subtotal >= s.freeThreshold) return 0;
  if (method === '超商取貨') return s.cvs;
  if (method === '面交') return s.pickup;
  return s.home;
}

function clearCart() {
  for (const id of [...state.cart.keys()]) {
    state.cart.delete(id);
    renderCardAction(id);
  }
  updateCartBar();
  renderCheckoutItems();
}

async function submitOrder(e) {
  e.preventDefault();
  const f = e.target;
  const items = [...state.cart].map(([productId, quantity]) => ({ productId, quantity }));
  const body = {
    campaignId: state.campaign.id,
    items,
    recipient: {
      name: f.name.value.trim(),
      phone: f.phone.value.trim(),
      shipMethod: f.shipMethod.value,
      address: f.address.value.trim(),
    },
    customerNote: f.note.value.trim(),
  };

  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  btn.textContent = '送出中…';
  try {
    const res = await postJSON('/api/orders', body);
    if (!res.ok) throw new Error(res.error || '下單失敗');
    showConfirm(res);
    state.cart.clear();
    f.reset();
  } catch (err) {
    alert('下單失敗:' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '送出訂單';
  }
}

// ---------- 完成 ----------
function showConfirm({ orderNo, subtotal, shipping, total, payment }) {
  $('#confirm-no').textContent = orderNo;
  $('#confirm-subtotal').textContent = `NT$ ${(subtotal ?? total).toLocaleString()}`;
  $('#confirm-shipping').textContent = shipping ? `NT$ ${shipping.toLocaleString()}` : '免運';
  $('#confirm-total').textContent = `NT$ ${total.toLocaleString()}`;
  $('#pay-bank').textContent = payment.bank;
  $('#pay-account').textContent = payment.account;
  $('#pay-name').textContent = payment.name;

  const rf = $('#report-form');
  rf.dataset.orderNo = orderNo;
  rf.querySelector('button').disabled = false;
  rf.querySelector('input').value = '';
  showView('confirm');
}

async function reportPayment(e) {
  e.preventDefault();
  const f = e.target;
  const last5 = f.last5.value.trim();
  if (!/^\d{5}$/.test(last5)) return alert('請輸入帳號後五碼(5 位數字)');
  const res = await postJSON(`/api/orders/${f.dataset.orderNo}/report-payment`, { last5 });
  if (!res.ok) return alert('回報失敗:' + (res.error || ''));
  f.querySelector('button').disabled = true;
  alert('已回報,我們會盡快對帳並通知您 🙏');
}

// ---------- 我的訂單 ----------
async function loadOrders() {
  const { orders } = await fetch('/api/me/orders').then((r) => r.json());
  const box = $('#orders-list');
  box.innerHTML = '';
  if (!orders.length) {
    box.innerHTML = '<p class="muted">還沒有訂單。</p>';
  }
  for (const o of orders) {
    const el = document.createElement('div');
    el.className = 'order-card';
    const itemsHtml = o.items
      .map((i) => `<li><span>${esc(i.product_name)}</span><span class="muted">x${i.quantity}</span></li>`)
      .join('');
    el.innerHTML = `
      <div class="order-head">
        <span class="order-no">${o.order_no}</span>
        <span class="badge badge-${o.status}">${STATUS[o.status] || o.status}</span>
      </div>
      <ul class="order-items">${itemsHtml}</ul>
      <div class="order-foot">${o.shipping_fee > 0 ? `運費 NT$ ${o.shipping_fee} · ` : ''}合計 NT$ ${o.total.toLocaleString()}</div>`;
    box.appendChild(el);
  }
  showView('orders');
}

// ---------- 視圖切換 ----------
function showView(name) {
  for (const v of $$('.view')) v.hidden = v.id !== `view-${name}`;
  if (name === 'campaign') updateCartBar();   // 內含 cart-bar 顯示邏輯
  else $('#cart-bar').hidden = true;          // 其他頁一律隱藏結帳列
}

function bindStaticUI() {
  $('#checkout-btn').onclick = goCheckout;
  $('#clear-cart').onclick = clearCart;
  $('#checkout-form').onsubmit = submitOrder;
  $('#checkout-form').shipMethod.onchange = renderCheckoutItems; // 換取貨方式即時更新運費
  $('#report-form').onsubmit = reportPayment;
  $('#orders-btn').onclick = loadOrders;
  $('#user-chip').onclick = logout;
  $('#home-btn').onclick = () => showView('campaign');

  // 商品介紹頁:數量 + 加入購物車
  $('#d-inc').onclick = () => { detailQty++; $('#d-qty').textContent = detailQty; };
  $('#d-dec').onclick = () => { detailQty = Math.max(1, detailQty - 1); $('#d-qty').textContent = detailQty; };
  $('#d-add').onclick = () => {
    if (!detailProduct) return;
    addToCart(detailProduct.id, detailQty);
    showView('campaign');
  };
  for (const b of $$('[data-go]')) {
    b.onclick = () => (b.dataset.go === 'orders' ? loadOrders() : showView(b.dataset.go));
  }
}

// ---------- 小工具 ----------
function postJSON(url, body) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => r.json());
}
function showLogin(label, onClick) {
  const btn = $('#login-btn');
  btn.textContent = label;
  btn.hidden = false;
  btn.onclick = onClick;
}
function showUser(name) {
  const chip = $('#user-chip');
  chip.textContent = `${name} ▾`;
  chip.hidden = false;
}

async function logout() {
  if (!confirm('要登出嗎?')) return;
  await postJSON('/api/auth/logout', {});
  location.reload();
}
function setStatus(text) {
  const el = $('#status');
  el.textContent = text;
  el.hidden = !text;
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

main().catch((e) => {
  console.error(e);
  setStatus('發生錯誤:' + e.message);
});
