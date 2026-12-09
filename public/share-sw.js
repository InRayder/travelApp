/* 分享進 App（Web Share Target，POST）：把分享的標題、文字、網址與第一張圖片暫存起來，再打開 /share。
   由 workbox 的 importScripts 載入（vite.config.ts）。App 端在 src/services/shareInbox.ts 讀取。 */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== '/share-target') return
  event.respondWith((async () => {
    try {
      const form = await event.request.formData()
      const cache = await caches.open('share-inbox')
      for (const req of await cache.keys()) await cache.delete(req)
      const meta = {
        title: String(form.get('title') || ''),
        text: String(form.get('text') || ''),
        url: String(form.get('url') || ''),
        files: [],
        at: Date.now()
      }
      const files = form.getAll('files').filter((f) => f && typeof f !== 'string')
      if (files[0]) {
        const key = '/share-inbox/file-0'
        await cache.put(key, new Response(files[0], { headers: { 'content-type': files[0].type || 'image/jpeg' } }))
        meta.files.push({ key, type: files[0].type, name: files[0].name })
      }
      await cache.put('/share-inbox/meta', new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }))
    } catch (e) {
      // 讀不到就還是打開分享頁，讓使用者自己貼
    }
    return Response.redirect('/share?inbox=1', 303)
  })())
})
