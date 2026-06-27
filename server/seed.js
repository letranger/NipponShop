// 建立一筆示範檔期 + 4 項樣本商品(取自 go1buy1 日本館的真實品項,僅供版面示意)。
// 已有檔期資料時自動略過。
import db from './db.js';

const { n } = db.prepare('SELECT COUNT(*) AS n FROM campaigns').get();
if (n > 0) {
  console.log('已有檔期資料,略過 seed。');
  process.exit(0);
}

const c = db
  .prepare(
    `INSERT INTO campaigns (title, description, status, open_at, close_at)
     VALUES (?, ?, 'open', datetime('now'), datetime('now', '+14 days'))`
  )
  .run(
    '日本人氣精選 第一團',
    '試水溫首團,精選日本話題商品。期末截單後統一向日本採購,海運回台後分批出貨。'
  );

const campaignId = c.lastInsertRowid;

const insertProduct = db.prepare(
  `INSERT INTO products (campaign_id, name, description, image_url, price, sort_order)
   VALUES (?, ?, ?, ?, ?, ?)`
);

// [名稱, 說明, 圖片URL, 價格, 排序]
const products = [
  [
    '明星同款 果凍鉑金包 Jelly Firkin',
    '半透明霧面果凍材質手袋,精品 TPU 等級,版型同 35 Birkin(35×25×15cm),可手提或肩背,四色可選。',
    'https://lh3.googleusercontent.com/9TOkv9ife-4SLPCgjzsymGXTizaj8JkDrzZCmDsuF0vYbcdzFEu75XkcSEWcKkJc23bLI_woOR1P-5q4dRdz_KjQWLsqdvrtIOVLM0iQA0jmvg=s475',
    3990,
    1,
  ],
  [
    '迪士尼 星空史迪奇 周邊',
    '日本/上海迪士尼「星夢史迪奇」系列,玩偶、吊飾、保溫杯、化妝包等,日本版眼睛採真珍珠裝飾。',
    'https://lh3.googleusercontent.com/5ElCTaQDxOV0tLahLmL0jcyAAyaNSnnH9i1y1wzziFu8-A9CraGuqMmdMGQCchgZKXXlCrHxqLvOobpKNCF2cFkPD57oKsenx5gMo2UIN1JYOUs=s475',
    690,
    2,
  ],
  [
    '日本郵票套票 浮世繪・鬼滅・三麗鷗',
    '日本郵局精美紀念郵票與限量套票,高級印刷,含浮世繪與動漫角色設計,每套貼紙式郵票。',
    'https://lh3.googleusercontent.com/hUakYeO04reHAp1jEhNGFSvVB3UmoKu8vuaC4puoeBLTZIY0Fa5iJFT79bwyGSbZQQiqa9uMdCz8eW_VfAB7uYK9sG_uuJCT4uVPo0OVEYdPZA=s475',
    290,
    3,
  ],
  [
    '水堂須佐男神社 御守・御朱印帳',
    '日本水堂須佐男神社直售御守、御朱印與御朱印帳,含貓咪光影櫻花華守、萬葉歌開運透光御守等祈福珍品。',
    'https://lh3.googleusercontent.com/KKbIrpjKcl2HtRhK5I0cYDbalMgHP6yh7GDflm8pd-49uHbNAF73UhDOE6F8wyq_duSW6sJW4yAdEaT_3f_H3MJ6G8E7C_dLfoh04sVmUGKB=s475',
    480,
    4,
  ],
];

const tx = db.transaction(() => {
  for (const p of products) insertProduct.run(campaignId, ...p);
});
tx();

// --- 下期商品預告(draft 檔期,僅展示不開賣)---
const preview = db
  .prepare(
    `INSERT INTO campaigns (title, description, status)
     VALUES (?, ?, 'draft')`
  )
  .run('日本人氣精選 第二團(預告)', '下期即將開賣的話題商品,敬請期待!');
const previewId = preview.lastInsertRowid;

// 價格 0 = 下期公布(前端顯示「敬請期待」)
const previewProducts = [
  [
    '富士山櫻花祈福御守',
    '新倉富士淺間神社限定款櫻花吊飾,祈願運勢提升、開運招福。',
    'https://lh3.googleusercontent.com/Z-9Uo9KYMqiqW1DsOg7mqKNKOoVV0-jms9IuO3goZLn-8y61Jy7CEU8K8jEAk9SMODlF69qK77Nnk6zR7okgfVZjWm8xWWk0EkBukpbXG9In_SQ=s475',
    0,
    1,
  ],
  [
    '迪士尼 春日米奇米妮好朋友系列',
    '日本迪士尼春季系列,吊飾、購物袋、肩背包、保溫瓶、長巾、餅乾禮盒等多款周邊。',
    'https://lh3.googleusercontent.com/CXuWODQ1TKg-5Ia4d1-0O7mPUij-v2pHwIfa8N6H6DojEupfAUJhwODuS7GWG7sqc6Oc7IClZsL9I8uS7HYh3pvoMkpeN2lNZdSCZUBkR_H_gg=s475',
    0,
    2,
  ],
  [
    'WBC 2026 世界棒球經典賽・大谷翔平周邊',
    '多款日本 WBC 經典賽周邊,含大谷翔平吊飾、棒球帽、紀念球與應援毛巾等絕版品。',
    'https://lh3.googleusercontent.com/zN4cx8AJ2ktb-9N4aQhkWNVqkdfrWzBsHlD_F40V0vpMe1cjpE7oEShbB6zdBATekpCUG-8PRNbxtxKNL-grpZfNqHO4lw787uvrdcpCqBlv=s475',
    0,
    3,
  ],
  [
    'UGG 限定羊咩咩吊飾(3 色)',
    'UGG 限定款羊咩咩吊飾,拿鐵、奶油白、灰色三色可選。',
    'https://lh3.googleusercontent.com/djUlVMpFyV6ztf3PkZTlock-V574zOhr6zmeRyxRp3ga3HU9mBOWrIdSMaeJPQVoMUqmSrjvlYS68rMNAlgATgCpsNUKRzfPwWJu2A7U-dSQqA=s475',
    0,
    4,
  ],
];

const tx2 = db.transaction(() => {
  for (const p of previewProducts) insertProduct.run(previewId, ...p);
});
tx2();

console.log(
  `已建立檔期:本期(id=${campaignId},${products.length} 項)、下期預告(id=${previewId},${previewProducts.length} 項)。`
);
