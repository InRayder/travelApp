import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg', 'example/*.svg'],
      workbox: {
        // @google/genai 使 index 主 chunk 略超過預設 2MB 上限，故放寬快取限制
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // 登入代理（/__/auth）與 API 要真的連到伺服器，不能被離線快取的首頁攔下來
        navigateFallbackDenylist: [/^\/__\//, /^\/api\//, /^\/share-target/],
        // 旅途提醒：收到推播時顯示通知、點通知打開 App（public/push-sw.js）；分享進 App（public/share-sw.js）
        importScripts: ['push-sw.js', 'share-sw.js']
      },
      manifest: {
        name: 'Easy Trip',
        short_name: 'Easy Trip',
        lang: 'zh-TW',
        description: 'Easy Trip Itinerary',
        theme_color: '#ffffff',
        // 分享進 App：網址、文字、圖片都收（public/share-sw.js 暫存後打開 /share）
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [{ name: 'files', accept: ['image/*'] }]
          }
        },
        // Android 長按 App 圖示的捷徑（iOS 不支援）
        shortcuts: [
          { name: '今天', short_name: '今天', url: '/today', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: '拍收據記帳', short_name: '拍收據', url: '/today?snap=receipt', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: '拍菜單翻譯', short_name: '拍菜單', url: '/today?snap=menu', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: '記一筆', short_name: '記一筆', url: '/accounting?add=1', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] }
        ],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    // 最大的兩個檔案約 1MB：maplibre-gl（只在開地圖時才載入）、FontAwesome 全套圖示（行程／攻略圖示名稱是動態的，不能只挑用到的）
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        // 把大型第三方套件拆成獨立檔案：首頁可平行下載，且 App 更新時這些檔案不變、可沿用瀏覽器快取
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/@google/genai/')) return 'vendor-genai'
          if (id.includes('/@fortawesome/')) return 'vendor-icons'
          if (id.includes('/leaflet/') || id.includes('/sortablejs/') || id.includes('/markdown-it/')) return 'vendor-ui'
          if (/\/node_modules\/(@vue|vue|vue-router|pinia|pinia-plugin-persistedstate)\//.test(id)) return 'vendor-vue'
        }
      }
    }
  },
  server: {
    host: true  // 監聽所有網路介面，允許手機等外部裝置訪問
  }
})
