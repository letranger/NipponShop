# NipponShop

日本代購・檔期制電商(自刻最小骨架)。
LINE Login + Fastify + SQLite,跑在自架 24H server。

## 🔗 線上 DEMO

**https://letranger.github.io/NipponShop/**

純前端展示版(`docs/`):用 `mock-api.js` 攔截所有 `/api/*` 請求回傳假資料,
免後端、免登入即可體驗「看檔期 → 加購物車 → 結帳 → 回報匯款 → 我的訂單」完整流程。
訂單只存在瀏覽器 localStorage,**不會真的下單**。正式版仍以 `server/`(Fastify + SQLite)為準。

## 技術組成

| 層 | 用什麼 |
|---|---|
| 前端 | LIFF(LINE 內網頁)+ 原生 HTML/JS,放在 `public/` |
| 後端 | Node.js + Fastify,`server/` |
| 資料庫 | SQLite(single file,`data/nipponshop.db`) |
| 登入 | LINE Login(後端驗證 id token) |
| 對外 | Cloudflare Tunnel(免費 HTTPS、免開 port) |

## 本機快速啟動

```bash
npm install
cp .env.example .env        # 預設 DEV_FAKE_LOGIN=1,可免 LINE 設定測試
npm run seed                # 建立一筆示範檔期 + 商品
npm run dev                 # http://localhost:3000
```

開瀏覽器到 `http://localhost:3000`,按「開發登入(測試帳號)」即可看到檔期商品列表。

## 上線(正式接 LINE)

1. 到 LINE Developers 建立 LINE Login channel + LIFF app。
2. `.env` 填入 `LIFF_ID`、`LINE_CHANNEL_ID`,並把 `DEV_FAKE_LOGIN` 設為 `0`。
3. 用 Cloudflare Tunnel 把網域指到本服務,取得 HTTPS 網址。
4. 把該 HTTPS 網址填回 LIFF 的 Endpoint URL。

## 目錄

```
server/
  app.js            進入點(Fastify + 靜態頁 + 路由)
  db.js             SQLite 連線 + 自動建表
  schema.sql        資料表結構
  session.js        登入 cookie
  seed.js           示範資料
  routes/
    auth.js         LINE 登入 / 查身分 / 登出
    campaigns.js    目前檔期 + 商品
public/
  index.html  app.js  style.css   前端 LIFF 頁
```

## 資料表

`users` / `campaigns` / `products` / `orders` / `order_items` / `order_status_history`
(金額一律台幣整數;`order_items` 對商品做快照;狀態異動寫入 history。)
