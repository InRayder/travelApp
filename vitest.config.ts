import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// 測試專用設定：不載入 PWA 外掛，避免測試時產生 service worker
// 日期字串（例如 9/10 (Tue)）依賴本地時區，固定時區讓測試結果穩定
process.env.TZ = 'UTC'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.ts', 'api/**/*.test.js'],
    restoreMocks: true
  }
})
