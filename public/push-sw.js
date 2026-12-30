/* 旅途提醒：由 Workbox 產生的 service worker 透過 importScripts 載入 */
const BADGE_CACHE = 'easy-trip-badge' // 跟 src/services/appBadge.ts 一樣

/* App 圖示的未讀數字加一；正開著 App 就不用 */
async function bumpBadge() {
  if (!self.navigator.setAppBadge) return
  const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  if (wins.some((c) => c.visibilityState === 'visible')) return
  const cache = await caches.open(BADGE_CACHE)
  const saved = await cache.match('/__badge')
  const n = (saved ? Number(await saved.text()) || 0 : 0) + 1
  await cache.put('/__badge', new Response(String(n)))
  await self.navigator.setAppBadge(n)
}

self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch (e) { data = { title: '阿琵出發', body: event.data && event.data.text() } }
  const title = data.title || '阿琵出發'
  if (data.badge) event.waitUntil(bumpBadge().catch(() => {}))
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    tag: data.tag || undefined,
    icon: '/pwa-192x192.png',
    // 狀態列的小圖示：Android 只看透明度，要用透明底的剪影
    badge: '/badge-96x96.png',
    data: { url: data.url || '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) {
      if ('focus' in c) {
        await c.focus()
        if ('navigate' in c) await c.navigate(url).catch(() => {})
        return
      }
    }
    await self.clients.openWindow(url)
  })())
})
