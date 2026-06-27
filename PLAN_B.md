# 方案 B：極簡自刻電商 — 開店流程與系統架構

> 建立日期：2026-06-21
> 適用：第一期試水溫，自架於私人 24H Server
> 目標：2–3 週上線，零月費，可承載 30–200 單/期

---

## Part 1：開店流程（從 0 到第一期出貨）

### 階段 0：前置決策（第 0 週）

| 項目 | 決策 | 備註 |
|------|------|------|
| 品牌名 + 網域 | 例：nipponshop.tw / .com | 註冊前先查商標 |
| 第一期選品 | 10–20 SKU | 服飾、文具、雜物 |
| 日本合作方 | 簽署備忘錄 | 採購流程、匯款方式、缺貨處理 |
| 客單價區間 | 例：NT$500–3,000 | 影響金流與物流選擇 |
| 收款方式 | 全額預收 | 見 PLANNING.md §3 |

### 階段 1：法務與金流申請（第 1 週，並行進行）

> ⚠️ 這階段最花**等待時間**，要先啟動。

#### 1.1 商業登記（建議但非絕對必要）
- **暫不登記也能跑第一期**，但金流抽成較高，且年底要併入個人綜所稅。
- 若要登記：選「**獨資行號**」最簡單
  - 至縣市政府商業科申請
  - 費用：約 NT$1,000–2,000
  - 時間：3–7 天
  - 之後辦稅籍登記（國稅局）：再 3–5 天

#### 1.2 綠界金流申請
| 商家類型 | 信用卡費率 | 撥款 | 條件 |
|---------|----------|------|------|
| **個人賣家**（無營登） | 約 4.3% + NT$10 | T+15 | 身分證 + 銀行帳戶 |
| **小型商家**（已營登） | 2.8% + NT$10 | T+5 | 商業登記證 + 負責人證件 |

申請項目：
- ✅ 信用卡（主力）
- ✅ ATM 虛擬帳號
- ✅ 超商代碼繳費（年長客群會用）
- ✅ 電子發票（綠界提供，每張約 NT$0.5–1）
- 申請時間：5–10 個工作天

#### 1.3 物流帳號
- **黑貓宅急便**：簽約後可月結，未簽約走超商收件每件 NT$120–150
- **7-11 交貨便 / 全家**：可走綠界整合，個人也能用，每件 NT$60–80
- 第一期建議：**綠界整合的超商取貨付款** + **黑貓宅配**雙軌

#### 1.4 LINE 官方帳號
- 申請 LINE Official Account（免費版起步）
- 開啟 LINE Notify token（用於後台通知）
- 之後可升級 LINE Login + LINE Pay

### 階段 2：系統開發（第 1–3 週，與 1 並行）

詳見 Part 2 系統架構。

開發里程碑：
- **W1**：商品列表、購物車、結帳頁 UI；資料庫 schema
- **W2**：綠界金流串接、訂單管理後台、電子郵件通知
- **W3**：物流串接、LINE Notify、UAT 測試、上線部署

### 階段 3：上線前準備（第 3 週末）

#### 3.1 法律文件（**必備**）
- [ ] **服務條款**（含七天鑑賞期排除條款）
- [ ] **隱私權政策**（個資蒐集、第三方傳輸給日本合作方）
- [ ] **退換貨政策**
- [ ] **海外代購聲明**（預計到貨時間僅供參考、缺貨處理）

> 模板可參考公平會、消保處網站，建議跑通後花 NT$5,000 請律師檢視。

#### 3.2 測試清單
- [ ] 信用卡測試交易（綠界測試環境）
- [ ] 超商取貨測試
- [ ] 發票開立測試
- [ ] LINE 通知測試
- [ ] 手機版瀏覽（80% 流量來自手機）
- [ ] SSL 憑證生效
- [ ] 備份機制（每日資料庫備份）

#### 3.3 內容準備
- [ ] 商品圖（每品至少 3 張，含情境圖、細節圖）
- [ ] 商品文案（材質、尺寸、產地、注意事項）
- [ ] 首頁文案（檔期說明、出貨流程圖）
- [ ] FAQ

### 階段 4：開賣（第 4 週）

#### 4.1 開檔流程
1. **預告期**（開賣前 3–7 天）：LINE/IG 預告商品
2. **開單日**：商品上架，倒數計時器
3. **收單期**（5–10 天）：每日進度更新
4. **截單日**：晚上 23:59 關閉購物車
5. **結算與下訂**：48 小時內整理清單給日本合作方
6. **匯款給日方**：依約定
7. **日本採購 + 集貨**（5–10 天）
8. **海運/空運**（3–14 天）
9. **台灣收貨 + 分裝**（2–3 天）
10. **批次出貨**（2–5 天內出完）
11. **滿意度回饋 + 二期預告**

#### 4.2 客服 SOP
- LINE 回覆時段：例 10:00–22:00
- 標準問題模板：缺貨、延遲、退款、瑕疵
- 異常處理：日方缺貨 → 24 小時內 LINE 通知 → 全額退款

---

## Part 2：系統架構

### 2.1 技術選型總覽

| 層 | 選擇 | 理由 |
|----|------|------|
| **前端** | Next.js 15（App Router）+ TypeScript | SEO 友好（SSR）、開發快、生態完整 |
| **UI** | Tailwind CSS + shadcn/ui | 不用刻元件、響應式內建 |
| **後端** | Next.js Route Handlers / Server Actions | 同一專案、不用拆服務 |
| **資料庫** | PostgreSQL 16 | 穩定、JSONB 好用 |
| **ORM** | Drizzle ORM | 輕量、type-safe、SQL 透明 |
| **驗證** | Lucia Auth / 自刻 session | 後台用，前台訪客不需登入 |
| **檔案儲存** | 本機 + Cloudflare R2 備份 | 商品圖 |
| **金流** | 綠界 ECPay AIO | 一站搞定 |
| **發票** | 綠界電子發票 API | 同源、好對帳 |
| **物流** | 綠界物流 API | 7-11 / 全家 / 黑貓 |
| **通知** | LINE Notify + Resend（Email） | 雙軌 |
| **部署** | Docker Compose on 你的 Server | 自架友善 |
| **反向代理 / SSL** | Caddy | 自動 Let's Encrypt |
| **監控** | Uptime Kuma（自架） | 免費好用 |
| **備份** | pg_dump + rclone → R2 | 每日異地備份 |

### 2.2 系統架構圖

```
                    ┌──────────────────────────────────┐
                    │  Cloudflare (DNS + CDN + WAF)    │
                    └──────────────┬───────────────────┘
                                   │
                    ┌──────────────▼───────────────────┐
                    │  Your 24H Server                 │
                    │  ┌────────────────────────────┐  │
                    │  │  Caddy (443, auto SSL)     │  │
                    │  └────────────┬───────────────┘  │
                    │               │                  │
                    │  ┌────────────▼───────────────┐  │
                    │  │  Next.js App (Docker)      │  │
                    │  │  - 前台商店                 │  │
                    │  │  - 後台管理                 │  │
                    │  │  - API Routes              │  │
                    │  └──┬───────────┬─────────────┘  │
                    │     │           │                │
                    │  ┌──▼───┐  ┌────▼──────────┐    │
                    │  │ PG   │  │ 本機檔案       │    │
                    │  └──────┘  └───────────────┘    │
                    └─────┬────────────────┬───────────┘
                          │                │
                ┌─────────▼──┐     ┌───────▼────────┐
                │ 綠界 ECPay │     │ Cloudflare R2  │
                │ - 金流     │     │ - 圖片 CDN     │
                │ - 發票     │     │ - 異地備份     │
                │ - 物流     │     └────────────────┘
                └────────────┘
                          │
                ┌─────────▼──────┐
                │ LINE Notify    │
                │ Resend Email   │
                └────────────────┘
```

### 2.3 資料庫 Schema（初版）

```sql
-- 檔期（每期一筆）
campaigns (
  id, name, slug,
  opens_at, closes_at,        -- 開單/截單時間
  expected_ship_at,           -- 預計出貨日
  status,                     -- draft|open|closed|shipping|done
  jpy_rate,                   -- 該期日圓匯率
  created_at, updated_at
)

-- 商品（綁定檔期）
products (
  id, campaign_id,
  name, slug, description,
  category,                   -- 服飾|文具|雜物|...
  jpy_price,                  -- 日本售價（日幣）
  twd_price,                  -- 賣給客戶價（台幣）
  cost_estimate,              -- 預估成本（內部用）
  stock_limit,                -- 限量（null = 不限）
  stock_sold,                 -- 已售出
  images jsonb,               -- 圖片 URL 陣列
  options jsonb,              -- 尺寸/顏色等
  status,                     -- active|hidden|sold_out
  created_at, updated_at
)

-- 訂單
orders (
  id, order_no,               -- 顯示用單號 NS20260621-001
  campaign_id,
  customer_name, customer_phone, customer_email,
  shipping_method,            -- cvs_711 | cvs_family | home
  shipping_address jsonb,     -- 結構化地址 or 超商門市
  payment_method,             -- credit | atm | cvs_code
  payment_status,             -- pending | paid | refunded | failed
  fulfillment_status,         -- pending | sourcing_jp | in_transit | arrived_tw | shipped | delivered | cancelled
  subtotal, shipping_fee, total,
  invoice_no,                 -- 發票號碼
  notes,                      -- 客戶備註
  internal_notes,             -- 內部備註
  paid_at, shipped_at,
  created_at, updated_at
)

order_items (
  id, order_id, product_id,
  product_snapshot jsonb,     -- 下單當時的商品快照
  qty, unit_price, subtotal,
  option_selected jsonb,
  jp_status,                  -- pending | sourced | out_of_stock | refunded
  created_at
)

-- 金流交易記錄
payments (
  id, order_id,
  provider,                   -- ecpay
  provider_trade_no,
  amount, status,
  raw_response jsonb,
  created_at
)

-- 退款
refunds (
  id, order_id, amount,
  reason, status,
  created_at
)

-- 日本進貨記錄（內部）
jp_purchases (
  id, campaign_id, order_item_id,
  jp_supplier, jp_order_no,
  jpy_cost, status,
  received_at,
  created_at
)

-- 客戶（簡化，初期不做會員）
customers (
  id, phone, email, name,
  total_orders, total_spent,
  first_order_at, last_order_at
)

-- 後台使用者
admin_users (id, email, password_hash, role, created_at)

-- 系統設定（檔期文案、運費表、模板）
settings (key, value jsonb, updated_at)
```

### 2.4 頁面結構

```
前台（公開）
├── /                       首頁（當期檔期介紹 + 倒數）
├── /campaigns/[slug]       檔期頁
├── /products/[slug]        商品詳情
├── /cart                   購物車
├── /checkout               結帳
├── /checkout/success       下單完成
├── /orders/lookup          訂單查詢（輸入單號 + 電話）
├── /orders/[orderNo]       訂單詳情（含進度時間軸）
├── /faq, /terms, /privacy  靜態頁
└── /api/
    ├── /webhooks/ecpay/payment    綠界付款回調
    ├── /webhooks/ecpay/logistics  物流狀態回調
    └── /webhooks/ecpay/invoice    發票回調

後台（/admin，需登入）
├── /admin                  Dashboard（當期銷售、待處理）
├── /admin/campaigns        檔期管理（CRUD）
├── /admin/products         商品管理（CRUD + 匯入 CSV）
├── /admin/orders           訂單列表 + 篩選
├── /admin/orders/[id]      訂單詳情 + 狀態操作
├── /admin/jp-purchases     日本進貨對帳
├── /admin/shipments        批次出貨工具（產生託運單）
├── /admin/customers        客戶列表
├── /admin/reports          銷售/獲利報表
└── /admin/settings         系統設定
```

### 2.5 關鍵流程

#### 結帳流程
```
1. 客戶選商品 → 加購物車（localStorage + Server Action 同步）
2. 進入 /checkout：填寫資料、選超商門市（綠界選店 API）、選付款
3. 提交 → 建立 order（pending）+ order_items
4. 呼叫綠界 AIO API → 取得付款連結 / 跳轉
5. 客戶完成付款
6. 綠界 callback → 更新 order.payment_status = paid
7. 觸發：
   - 寄送確認 Email（Resend）
   - LINE Notify 通知管理員「新訂單」
   - 開立電子發票（綠界 API）
   - 庫存扣減（stock_sold++）
```

#### 訂單狀態機
```
pending      ─付款失敗→   cancelled
   │
   付款成功
   ▼
paid ──→ sourcing_jp ──→ in_transit ──→ arrived_tw ──→ shipped ──→ delivered
                  │
                  缺貨
                  ▼
              partial_refund / full_refund
```

#### 批次出貨流程
- 後台勾選多張 arrived_tw 訂單
- 一鍵呼叫綠界物流 API → 產生託運單 PDF
- 列印 → 黏貼 → 交給物流
- 系統自動轉 shipped、發送通知 + 物流追蹤連結

### 2.6 安全性檢核

| 項目 | 做法 |
|------|------|
| HTTPS | Caddy 自動 Let's Encrypt |
| SQL Injection | Drizzle ORM 參數化查詢 |
| XSS | Next.js 預設轉義 + CSP header |
| CSRF | Server Actions 內建 |
| 後台暴力破解 | rate limit + 強密碼 + 2FA（TOTP） |
| 金流 callback 驗簽 | 綠界 CheckMacValue 驗證 |
| 個資 | 不存信用卡（綠界託管） |
| 機敏資料加密 | DB 欄位加密敏感欄（電話可選） |
| 備份 | pg_dump 每日 → R2，保留 30 天 |
| 日誌 | 訪問日誌 + 錯誤日誌，至少保 90 天 |
| 防火牆 | UFW 只開 80/443/SSH |
| SSH | key-only、改 port、fail2ban |

### 2.7 部署（Docker Compose）

```yaml
services:
  app:
    build: .
    env_file: .env.production
    depends_on: [db]
    restart: unless-stopped

  db:
    image: postgres:16-alpine
    volumes: [pgdata:/var/lib/postgresql/data]
    environment: { ... }
    restart: unless-stopped

  caddy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
    restart: unless-stopped

  backup:
    image: postgres:16-alpine
    volumes: [./backups:/backups]
    entrypoint: |
      sh -c 'while true; do
        pg_dump ... | gzip > /backups/$(date +%F).sql.gz
        sleep 86400
      done'

volumes:
  pgdata: {}
  caddy_data: {}
```

### 2.8 開發時程細項（2–3 週）

#### Week 1：骨架 + 前台
- Day 1：專案初始化、Docker 環境、DB schema、Drizzle 設定
- Day 2–3：商品列表、商品詳情、檔期頁
- Day 4–5：購物車（Server Action + localStorage）
- Day 6–7：結帳頁、訂單建立邏輯

#### Week 2：金流物流 + 後台
- Day 8–9：綠界 AIO 串接、callback 處理
- Day 10：發票串接
- Day 11：綠界選店 + 物流 API
- Day 12–14：後台 CRUD（檔期、商品、訂單）

#### Week 3：通知 + 收尾
- Day 15：LINE Notify + Email 通知
- Day 16：批次出貨工具
- Day 17：訂單查詢頁、訂單狀態時間軸
- Day 18：法律頁、FAQ
- Day 19–20：UAT、修 bug、效能優化
- Day 21：上線部署、DNS 切換

### 2.9 後續迭代方向（第二期以後）

- LINE Login（一鍵登入）
- 會員系統 + 紅利點數
- 心願清單（給下期參考）
- 推播訊息（LINE OA + 訊息 API）
- 進階報表（毛利、客戶 LTV）
- 多檔期並行
- 預購保留名額 / 候補名單
- A/B 測試商品圖

---

## Part 3：成本估算（第一期）

| 項目 | 金額 | 備註 |
|------|------|------|
| 網域 | NT$500/年 | .com |
| Cloudflare | NT$0 | 免費版夠用 |
| R2 儲存 | NT$0–50/月 | 10GB 內免費 |
| Server | NT$0 | 你的私人 Server |
| Resend Email | NT$0 | 每月 3,000 封免費 |
| LINE Notify | NT$0 | 免費 |
| 綠界開戶 | NT$0 | 抽成制 |
| 商業登記（選） | NT$2,000 | 可延後 |
| 律師審條款（選） | NT$5,000 | 可用模板先頂 |
| **最低啟動成本** | **NT$500** | 不含營登 |
| **建議啟動成本** | **NT$7,500** | 含營登 + 律師 |

## Part 4：風險與後備計畫

| 風險 | 應對 |
|------|------|
| Server 當機 | Uptime Kuma 監控 + LINE 告警；備援：暫時將 DNS 指向 Vercel 部署的同一份程式碼 |
| 流量爆量 | Cloudflare 緩存靜態頁；DB connection pool 設好 |
| 金流被拒（無營登） | 預備走「個人收款連結」過渡 |
| 程式 bug 影響下單 | 上線前完整 UAT；保留手動補單流程（Google Sheet 接住）|
| 資料遺失 | 每日異地備份 R2；保留 30 天 |
| 法律糾紛 | 條款明確；保留所有 LINE 對話紀錄 |
| 你沒空維護 | 程式碼乾淨、文件齊全；保留「降級回方案 A（Google Form）」的退路 |

---

## Part 5：下一步行動清單

立刻可做：
- [ ] 確認品牌名與網域（先註冊卡位）
- [ ] 註冊綠界帳號（先用個人，等營登再升級）
- [ ] 申請 LINE Notify token
- [ ] 我開始建立專案骨架（Next.js + Drizzle + Docker）

等待類（並行）：
- [ ] 商業登記送件
- [ ] 與日本合作方確認合作條款
- [ ] 準備第一期商品清單與圖片

---

## 修訂紀錄
- 2026-06-21：初版，含開店流程與系統架構
