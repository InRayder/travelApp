import { fileURLToPath, URL } from 'node:url'

import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { readdirSync, readFileSync } from 'node:fs'

// 預覽版（Vercel 的 PR 預覽部署，或本機設 PREVIEW_BUILD=1）：App 名稱、圖示、頁首都標「測試版」，裝到手機不會跟正式版搞混
const isPreviewBuild = (!!process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') || process.env.PREVIEW_BUILD === '1'
const buildInfo = {
  preview: isPreviewBuild,
  branch: process.env.VERCEL_GIT_COMMIT_REF || '',
  sha: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7)
}
const iconDir = isPreviewBuild ? 'preview/' : ''

/** 匯入訂單讀 PDF 用的中日韓字碼表，讀到才下載。build 時放到 /pdf-cmaps/，開發時直接從套件拿 */
const cmapDir = path.resolve(__dirname, 'node_modules/pdfjs-dist/cmaps')
const pdfCmaps = (): Plugin => ({
  name: 'pdf-cmaps',
  configureServer(server) {
    server.middlewares.use('/pdf-cmaps', (req, res, next) => {
      const file = path.basename(req.url || '')
      if (!/^[\w-]+\.bcmap$/.test(file)) return next()
      try { res.end(readFileSync(path.join(cmapDir, file))) } catch { next() }
    })
  },
  generateBundle() {
    for (const f of readdirSync(cmapDir).filter(f => f.endsWith('.bcmap'))) this.emitFile({ type: 'asset', fileName: `pdf-cmaps/${f}`, source: readFileSync(path.join(cmapDir, f)) })
  }
})

// https://vite.dev/config/
export default defineConfig({
  define: {
    __BUILD_INFO__: JSON.stringify(buildInfo)
  },
  plugins: [
    vue(),
    pdfCmaps(),
    {
      // 預覽版：主畫面名稱（iPhone 讀 apple-mobile-web-app-title、title）與 iPhone 圖示換成測試版
      name: 'preview-build-html',
      transformIndexHtml(html) {
        if (!isPreviewBuild) return html
        return html
          .replace('href="/apple-touch-icon.png"', 'href="/preview/apple-touch-icon.png"')
          .replace(/<title>[^<]*<\/title>/, '<title>阿琵出發 測試版</title>')
          .replace('content="阿琵"', 'content="阿琵測試版"')
      }
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'badge-96x96.png', 'example/*.svg', 'example/*.jpg', ...(isPreviewBuild ? ['preview/*.png'] : [])],
      workbox: {
        // @google/genai 使 index 主 chunk 略超過預設 2MB 上限，故放寬快取限制
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // 讀 PDF 的套件很大又很少用，匯入訂單時才下載
        // 立體小城市也是打開天氣或圖鑑才下載，用過的留著（下面的 city3d）
        globIgnores: ['**/vendor-pdf-*.js', '**/vendor-three-*.js', '**/city3d-*.js', 'isolation.html', 'isolation/**', 'assets/isolation-*.js'],
        // 登入代理（/__/auth）與 API 要真的連到伺服器，不能被離線快取的首頁攔下來
        navigateFallbackDenylist: [/^\/__\//, /^\/\.well-known\//, /^\/api\//, /^\/share-target/, /^\/isolation/],
        // 旅途提醒：收到推播時顯示通知、點通知打開 App（public/push-sw.js）；分享進 App（public/share-sw.js）
        importScripts: ['push-sw.js', 'share-sw.js'],
        // 圖卡字型分成上百個小檔，不預先下載；用過的留在裝置上，下次不用重抓
        runtimeCaching: [{
          urlPattern: /\/assets\/(?:vendor-three|city3d)-[^/]+\.js$/,
          handler: 'CacheFirst',
          options: { cacheName: 'city3d', expiration: { maxEntries: 6 }, cacheableResponse: { statuses: [200] } }
        }, {
          // 使用說明的配圖：打開那一項才下載，看過的離線也看得到；檔名不變，所以有網路時順便換新的
          urlPattern: /\/help\/[^/]+\.webp$/,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'help-shots', expiration: { maxEntries: 200 }, cacheableResponse: { statuses: [200] } }
        }, {
          urlPattern: /\/assets\/[^/]+\.woff2$/,
          handler: 'CacheFirst',
          options: { cacheName: 'card-fonts', expiration: { maxEntries: 300 }, cacheableResponse: { statuses: [200] } }
        }, {
          // 旅行手札：海岸線（一塊一個小檔）、阿琵的底圖、滿分版海報、長篇的圖，用過的留著，旅途中沒網路也能用
          urlPattern: /\/journal\/coast\/[^/]+\.json$|\/assets\/(?:ap|film|long)-[^/]+\.webp$/,
          handler: 'CacheFirst',
          options: { cacheName: 'journal-art', expiration: { maxEntries: 400 }, cacheableResponse: { statuses: [200] } }
        }]
      },
      manifest: {
        name: isPreviewBuild ? '阿琵出發 測試版' : '阿琵出發',
        short_name: isPreviewBuild ? '阿琵測試版' : '阿琵',
        lang: 'zh-TW',
        description: '和旅伴一起排行程、記帳，旅途中看今天要做什麼',
        theme_color: isPreviewBuild ? '#DC2626' : '#ffffff',
        // 分享進 App：網址、文字、圖片都收（public/share-sw.js 暫存後打開 /share）
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [{ name: 'files', accept: ['image/*', 'application/pdf', '.pdf', 'text/calendar', '.ics'] }]
          }
        },
        // Android 長按 App 圖示的捷徑（iOS 不支援）
        shortcuts: [
          // 手機只顯示前面幾個，最常用的放前面，順序跟阿琵的快速動作一樣
          { name: '拍收據記帳', short_name: '拍收據', url: '/today?snap=receipt', icons: [{ src: `${iconDir}pwa-192x192.png`, sizes: '192x192' }] },
          { name: '記一筆', short_name: '記一筆', url: '/accounting?add=1', icons: [{ src: `${iconDir}pwa-192x192.png`, sizes: '192x192' }] },
          { name: '出示票券', short_name: '票券', url: '/today?find=ticket', icons: [{ src: `${iconDir}pwa-192x192.png`, sizes: '192x192' }] },
          { name: '拍菜單翻譯', short_name: '拍菜單', url: '/today?snap=menu', icons: [{ src: `${iconDir}pwa-192x192.png`, sizes: '192x192' }] },
          { name: '今天', short_name: '今天', url: '/today', icons: [{ src: `${iconDir}pwa-192x192.png`, sizes: '192x192' }] }
        ],
        icons: [
          {
            src: `${iconDir}pwa-192x192.png`,
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: `${iconDir}pwa-512x512.png`,
            sizes: '512x512',
            type: 'image/png'
          },
          {
            // Android 會把圖示裁成圓形或其他形狀，這張的圖案縮在中間安全區
            src: `${iconDir}pwa-maskable-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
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
      // isolation.html：在手機上測隔離框（src/services/pageFrame.ts）用的頁面，App 裡沒有入口
      input: { index: path.resolve(__dirname, 'index.html'), isolation: path.resolve(__dirname, 'isolation.html') },
      output: {
        // 把大型第三方套件拆成獨立檔案：首頁可平行下載，且 App 更新時這些檔案不變、可沿用瀏覽器快取
        manualChunks(id) {
          if (id.includes('/src/city3d/')) return 'city3d'
          if (!id.includes('node_modules')) return
          if (id.includes('/node_modules/three/')) return 'vendor-three'
          if (id.includes('/@google/genai/')) return 'vendor-genai'
          if (id.includes('/pdfjs-dist/')) return 'vendor-pdf'
          if (id.includes('/@fortawesome/')) return 'vendor-icons'
          if (id.includes('/leaflet/') || id.includes('/sortablejs/') || id.includes('/markdown-it/')) return 'vendor-ui'
          if (/\/node_modules\/(@vue|vue|vue-router|pinia|pinia-plugin-persistedstate)\//.test(id)) return 'vendor-vue'
        }
      }
    }
  }
})
