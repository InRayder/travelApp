/**
 * App 圖示上的未讀數字（Badging API）：旅伴動態推播進來時由 public/push-sw.js 加一，打開 App 就清掉。
 * 已安裝的 PWA 在 Windows、macOS、iPhone（加到主畫面）會顯示；不支援的瀏覽器什麼都不做。
 */
/** 跟 public/push-sw.js 一樣：未讀數存在這個 Cache（service worker 不能用 localStorage） */
const BADGE_CACHE = 'easy-trip-badge'

export async function clearBadge(): Promise<void> {
    try {
        if ('caches' in window) await caches.delete(BADGE_CACHE)
        await (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.()
    } catch { /* 沒有權限或不支援 */ }
}

/** App.vue 呼叫一次：打開時、從背景回來時清掉 */
export function startBadge(): void {
    if (document.visibilityState === 'visible') void clearBadge()
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void clearBadge()
    })
}
