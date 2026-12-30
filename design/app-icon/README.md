# App 圖示原稿

黃底的阿琵，圖從 `src/components/mascot/apei.ts` 拿。改圖改 `scripts/app-icon.cjs`，再跑一次，這裡的 SVG 和 `public/` 的圖會一起重新產生（這裡的 SVG 不要手改）：

```bash
NODE_PATH=$(npm root -g) node scripts/app-icon.cjs
```

- `icon.svg`：主圖示（1024，四邊滿版，圓角交給系統裁）→ `public/pwa-192x192.png`、`pwa-512x512.png`、`apple-touch-icon.png`、`icon_base.png`
- `icon-maskable.svg`：Android maskable，臉和嘴縮在中間 80% 安全區，冠羽尾巴可以被切到一點 → `public/pwa-maskable-512x512.png`
- `favicon.svg`：瀏覽器分頁用，頭放大一點 → `public/favicon.ico`（16／32／48）
- `badge.svg`：Android 狀態列的通知小圖示。系統只看透明度、塗成單色，所以是透明底的白色剪影 → `public/badge-96x96.png`（`public/push-sw.js` 用）
- `icon-preview.svg`、`icon-maskable-preview.svg`：PR 預覽版加紅色「測試版」橫條 → `public/preview/*.png`

測試版的字要用 Noto Sans TC Black，電腦要先裝。產生完把圖打開看過再提交。
