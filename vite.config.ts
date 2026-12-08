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
        navigateFallbackDenylist: [/^\/__\//, /^\/api\//],
        // 旅途提醒：收到推播時顯示通知、點通知打開 App（public/push-sw.js）
        importScripts: ['push-sw.js']
      },
      manifest: {
        name: 'Easy Trip',
        short_name: 'Easy Trip',
        lang: 'zh-TW',
        description: 'Easy Trip Itinerary',
        theme_color: '#ffffff',
        share_target: {
          action: '/',
          method: 'GET',
          enctype: 'application/x-www-form-urlencoded',
          params: {
            title: 'title',
            text: 'text',
            url: 'url'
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
  server: {
    host: true  // 監聽所有網路介面，允許手機等外部裝置訪問
  }
})
