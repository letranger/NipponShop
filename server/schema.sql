-- NipponShop 資料庫結構(SQLite)
-- 全部用 IF NOT EXISTS,重複執行安全。

-- 會員(主鍵就是 LINE userId)
CREATE TABLE IF NOT EXISTS users (
  line_user_id   TEXT PRIMARY KEY,
  display_name   TEXT,
  default_name   TEXT,
  default_phone  TEXT,
  default_addr   TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 檔期(團)
CREATE TABLE IF NOT EXISTS campaigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  status      TEXT NOT NULL DEFAULT 'draft',
              -- draft / open / closed / purchasing / shipping / done
  open_at     TEXT,
  close_at    TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 商品(屬於某一檔期)
CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  name        TEXT NOT NULL,
  description TEXT,
  image_url   TEXT,
  price       INTEGER NOT NULL,        -- 台幣整數(元)
  stock_limit INTEGER,                 -- NULL = 不限量
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_campaign ON products(campaign_id);

-- 訂單
CREATE TABLE IF NOT EXISTS orders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no      TEXT NOT NULL UNIQUE,
  line_user_id  TEXT NOT NULL REFERENCES users(line_user_id),
  campaign_id   INTEGER NOT NULL REFERENCES campaigns(id),

  status        TEXT NOT NULL DEFAULT 'pending_payment',
                -- pending_payment / payment_reported / paid / ordered
                -- / arrived / shipped / completed
                -- / cancelled / refunding / refunded

  subtotal      INTEGER NOT NULL DEFAULT 0,
  shipping_fee  INTEGER NOT NULL DEFAULT 0,
  total         INTEGER NOT NULL DEFAULT 0,

  recipient_name  TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  ship_method     TEXT,
  ship_address    TEXT,

  payment_last5 TEXT,
  paid_at       TEXT,

  tracking_no   TEXT,
  shipped_at    TEXT,

  customer_note TEXT,
  admin_note    TEXT,

  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user     ON orders(line_user_id);
CREATE INDEX IF NOT EXISTS idx_orders_campaign ON orders(campaign_id);
CREATE INDEX IF NOT EXISTS idx_orders_status   ON orders(status);

-- 訂單品項(對商品做快照)
CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  unit_price   INTEGER NOT NULL,
  quantity     INTEGER NOT NULL,
  subtotal     INTEGER NOT NULL,
  item_status  TEXT NOT NULL DEFAULT 'normal'  -- normal / out_of_stock / refunded
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

-- 訂單狀態異動歷史
CREATE TABLE IF NOT EXISTS order_status_history (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status   TEXT NOT NULL,
  note        TEXT,
  created_by  TEXT,                            -- customer / admin / system
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_history_order ON order_status_history(order_id);
