// 後台:登入 → 訂單管理(推進狀態)/ 檔期商品管理。
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const STATUS = {
  pending_payment: '待付款', payment_reported: '待確認', paid: '已付款',
  ordered: '已代購', arrived: '已到貨', shipped: '已出貨', completed: '已完成',
  cancelled: '已取消', refunding: '退款中', refunded: '已退款',
};

// 各狀態可推進的下一步 [目標狀態, 按鈕文字]
const NEXT = {
  pending_payment: [['paid', '確認收款'], ['cancelled', '取消']],
  payment_reported: [['paid', '確認收款'], ['pending_payment', '退回待付款'], ['cancelled', '取消']],
  paid: [['ordered', '標記已代購'], ['refunding', '退款']],
  ordered: [['arrived', '標記已到貨'], ['refunding', '退款']],
  arrived: [['shipped', '出貨(填單號)'], ['refunding', '退款']],
  shipped: [['completed', '標記完成']],
  refunding: [['refunded', '完成退款']],
};

const FILTERS = [
  ['', '全部'], ['payment_reported', '待確認'], ['paid', '已付款'],
  ['ordered', '已代購'], ['arrived', '已到貨'], ['shipped', '已出貨'],
];

let currentFilter = '';

// ---------- 啟動 ----------
async function main() {
  bindUI();
  const res = await fetch('/api/admin/me');
  if (res.ok) showApp();
}

function bindUI() {
  $('#login-form').onsubmit = doLogin;
  $('#logout').onclick = doLogout;
  for (const t of $$('.tab')) t.onclick = () => switchTab(t.dataset.tab);
  $('#new-campaign').onsubmit = createCampaign;
}

async function doLogin(e) {
  e.preventDefault();
  const password = e.target.password.value;
  const res = await postJSON('/api/admin/login', { password });
  if (!res.ok) return ($('#login-err').hidden = false);
  showApp();
}
async function doLogout() {
  await postJSON('/api/admin/logout', {});
  location.reload();
}

function showApp() {
  $('#login').hidden = true;
  $('#tabs').hidden = false;
  renderFilters();
  switchTab('orders');
}

function switchTab(name) {
  for (const t of $$('.tab')) t.classList.toggle('active', t.dataset.tab === name);
  $('#tab-orders').hidden = name !== 'orders';
  $('#tab-campaigns').hidden = name !== 'campaigns';
  if (name === 'orders') loadOrders();
  else loadCampaigns();
}

// ---------- 訂單 ----------
function renderFilters() {
  const box = $('#status-filter');
  box.innerHTML = '';
  for (const [val, label] of FILTERS) {
    const b = document.createElement('button');
    b.className = 'chip' + (val === currentFilter ? ' active' : '');
    b.textContent = label;
    b.onclick = () => { currentFilter = val; renderFilters(); loadOrders(); };
    box.appendChild(b);
  }
}

async function loadOrders() {
  const url = '/api/admin/orders' + (currentFilter ? `?status=${currentFilter}` : '');
  const { orders } = await fetch(url).then((r) => r.json());
  const box = $('#orders');
  box.innerHTML = orders.length ? '' : '<p class="muted">沒有訂單。</p>';
  for (const o of orders) box.appendChild(orderCard(o));
}

function orderCard(o) {
  const el = document.createElement('div');
  el.className = 'card';
  const items = o.items
    .map((i) => `<li>${esc(i.product_name)} <span class="muted">x${i.quantity}</span> <span class="r">NT$ ${i.subtotal.toLocaleString()}</span></li>`)
    .join('');
  const actions = (NEXT[o.status] || [])
    .map(([to, label]) => `<button class="btn sm" data-to="${to}">${label}</button>`)
    .join('');
  el.innerHTML = `
    <div class="card-head">
      <span class="ono">${o.order_no}</span>
      <span class="badge badge-${o.status}">${STATUS[o.status] || o.status}</span>
    </div>
    <div class="meta">
      ${esc(o.recipient_name)} / ${esc(o.recipient_phone)} / ${esc(o.ship_method || '-')}
      ${o.ship_address ? '<br>' + esc(o.ship_address) : ''}
      ${o.payment_last5 ? `<br>匯款後五碼:<b>${esc(o.payment_last5)}</b>` : ''}
      ${o.tracking_no ? `<br>物流單號:<b>${esc(o.tracking_no)}</b>` : ''}
      ${o.customer_note ? `<br>備註:${esc(o.customer_note)}` : ''}
    </div>
    <ul class="items">${items}</ul>
    <div class="card-foot">
      <span>合計 <b>NT$ ${o.total.toLocaleString()}</b></span>
      <span class="actions">${actions}</span>
    </div>`;
  for (const btn of el.querySelectorAll('[data-to]'))
    btn.onclick = () => advance(o, btn.dataset.to);
  return el;
}

async function advance(order, to) {
  const body = { to };
  if (to === 'shipped') {
    const tn = prompt('請輸入物流單號:', order.tracking_no || '');
    if (tn === null) return;
    body.trackingNo = tn.trim();
  }
  if (['cancelled', 'refunding'].includes(to)) {
    const note = prompt('原因(可空):', '');
    if (note === null) return;
    body.note = note.trim();
  }
  const res = await postJSON(`/api/admin/orders/${order.order_no}/status`, body);
  if (!res.ok) return alert('操作失敗:' + (res.error || ''));
  loadOrders();
}

// ---------- 檔期 / 商品 ----------
async function createCampaign(e) {
  e.preventDefault();
  const f = e.target;
  const res = await postJSON('/api/admin/campaigns', {
    title: f.title.value, description: f.description.value,
  });
  if (!res.ok) return alert('建立失敗');
  f.reset();
  loadCampaigns();
}

async function loadCampaigns() {
  const { campaigns } = await fetch('/api/admin/campaigns').then((r) => r.json());
  const box = $('#campaigns');
  box.innerHTML = '';
  for (const c of campaigns) box.appendChild(campaignCard(c));
}

const CAMPAIGN_STATUS = ['draft', 'open', 'closed', 'purchasing', 'shipping', 'done'];

function campaignCard(c) {
  const el = document.createElement('div');
  el.className = 'card';
  const opts = CAMPAIGN_STATUS
    .map((s) => `<option value="${s}" ${s === c.status ? 'selected' : ''}>${s}</option>`)
    .join('');
  const products = c.products
    .map(
      (p) => `<li>
        ${esc(p.name)} <span class="muted">NT$ ${p.price}</span>
        <button class="link-btn" data-toggle="${p.id}" data-active="${p.is_active}">
          ${p.is_active ? '下架' : '上架'}
        </button>
      </li>`
    )
    .join('');
  el.innerHTML = `
    <div class="card-head">
      <span class="ono">#${c.id} ${esc(c.title)}</span>
      <select class="status-sel">${opts}</select>
    </div>
    <div class="meta">${esc(c.description || '')}</div>
    <ul class="items">${products || '<li class="muted">尚無商品</li>'}</ul>
    <form class="inline-form add-product">
      <input name="name" placeholder="商品名" required>
      <input name="price" type="number" placeholder="價格" required style="width:90px">
      <input name="description" placeholder="說明">
      <button class="btn sm">新增商品</button>
    </form>`;

  el.querySelector('.status-sel').onchange = (ev) =>
    changeCampaignStatus(c.id, ev.target.value);
  el.querySelector('.add-product').onsubmit = (ev) => addProduct(ev, c.id);
  for (const b of el.querySelectorAll('[data-toggle]'))
    b.onclick = () => toggleProduct(b.dataset.toggle, b.dataset.active !== '1');
  return el;
}

async function changeCampaignStatus(id, status) {
  const res = await postJSON(`/api/admin/campaigns/${id}/status`, { status });
  if (!res.ok) alert('變更失敗');
  loadCampaigns();
}
async function addProduct(e, campaignId) {
  e.preventDefault();
  const f = e.target;
  const res = await postJSON('/api/admin/products', {
    campaignId,
    name: f.name.value,
    price: parseInt(f.price.value, 10),
    description: f.description.value,
  });
  if (!res.ok) return alert('新增失敗:' + (res.error || ''));
  f.reset();
  loadCampaigns();
}
async function toggleProduct(id, active) {
  await postJSON(`/api/admin/products/${id}/active`, { active });
  loadCampaigns();
}

// ---------- 工具 ----------
function postJSON(url, body) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => r.json().catch(() => ({ ok: r.ok })));
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

main();
