# App 圖示原稿

- `icon.svg`：主圖示（1024，四邊滿版，圓角交給系統裁）→ `public/pwa-192x192.png`、`pwa-512x512.png`、`apple-touch-icon.png`、`icon_base.png`
- `icon-maskable.svg`：Android maskable，圖案縮在中間 80% 安全區 → `public/pwa-maskable-512x512.png`
- `favicon.svg`：瀏覽器分頁用的簡化版（只留車票、定位針洞、星星）→ `public/favicon.ico`（16／32／48）
- `icon-preview.svg`、`icon-maskable-preview.svg`：PR 預覽版加紅色「測試版」橫條 → `public/preview/*.png`

改圖時用瀏覽器（或 Playwright）把 SVG 以 1024×1024 輸出 PNG 再縮小；測試版的字用 Noto Sans TC Black。
