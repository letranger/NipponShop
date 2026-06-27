# 部署到 Synology NAS（nipponshop.letranger.org）

把 NipponShop 跑在 NAS 上、用子網域對外、自動 HTTPS。
前提：`letranger.org` 已經指向這台 NAS、對外 80/443 已通（你既有的網站能開就代表通了）。

---

## 1. 把專案放上 NAS

把整個專案資料夾放到 NAS（例如 `File Station` 上傳，或 git clone）到：

```
/volume1/docker/nipponshop/
```

> `node_modules/` 和 `data/` 不用上傳（會自己重建/產生）。

## 2. 準備正式環境設定 `.env`

在該資料夾放一個 `.env`（用 `.env.example` 複製改）。**正式上線重點：**

```
PORT=3000
COOKIE_SECRET=<改成一段長亂碼>
DEV_FAKE_LOGIN=0            # ← 關掉假登入,改用真 LINE

LIFF_ID=<LINE 後台拿>
LINE_CHANNEL_ID=<LINE 後台拿>

ADMIN_PASSWORD=<只有你知道的密碼>

# 運費規則
SHIP_FEE_HOME=120
SHIP_FEE_CVS=60
SHIP_FEE_PICKUP=0
FREE_SHIP_THRESHOLD=2000

# 匯款資訊
PAYMENT_BANK=...
PAYMENT_ACCOUNT=...
PAYMENT_NAME=...
```

## 3. 用 Container Manager 啟動

DSM → **Container Manager** → **專案(Project)** → 新增：
- 路徑選 `/volume1/docker/nipponshop`
- 它會讀到 `docker-compose.yml` → 按「建置 / 啟動」

容器會在 NAS 內部監聽 **3000** 埠。

**第一次要建立示範資料(可選):**
Container Manager 進到容器 → 終端機,或用 SSH:
```
docker exec -it nipponshop node server/seed.js
```
（不跑也行，登入後台自己開檔期、上架商品即可。）

## 4. 加子網域 DNS

到你管理 `letranger.org` 的 DNS（註冊商或 Synology DDNS）新增一筆，指到跟 `letranger.org` 同一個位置：

```
nipponshop   A     <你的對外 IP>
# 或 CNAME 指到 letranger.org
```

## 5. DSM 反向代理（把子網域導到容器）

控制台 → **登入入口網站 / Login Portal** → **進階** → **反向代理伺服器** → 新增：

| 來源 | 目的地 |
|---|---|
| HTTPS · `nipponshop.letranger.org` · 443 | HTTP · `localhost` · 3000 |

## 6. 申請 HTTPS 憑證（LIFF 必須）

控制台 → **安全性** → **憑證** → 新增 → **Let's Encrypt**：
- 網域填 `nipponshop.letranger.org`
- 簽發後,在「設定」把這張憑證指派給上面那個反向代理服務

完成後開 `https://nipponshop.letranger.org` 應該有綠鎖。

## 7. 接上 LINE

LINE Developers 後台 → 你的 LIFF app：
- **Endpoint URL** 填 `https://nipponshop.letranger.org`
- 把 LIFF channel 的 `LIFF_ID`、`LINE_CHANNEL_ID` 填回 `.env`，重啟容器

之後手機在 LINE 內開、電腦掃 QR 都能真實登入。

---

## 更新版本

改了程式後,重新上傳 → Container Manager 對該專案按「**重新建置 / 重啟**」即可。
`data/` 是掛載的，資料庫不會因重建而消失。

## 備份

備份就是複製 `data/nipponshop.db` 一個檔。可在 DSM **任務排程器**設每日複製到別的資料夾或雲端。
