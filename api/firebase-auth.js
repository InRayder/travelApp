/**
 * Firebase 登入的同網域代理：把 /__/auth/* 轉給 Firebase 的登入網域（xxx.firebaseapp.com）。
 *
 * 為什麼需要：加到主畫面的 App 不能開彈出視窗，只能整頁導向登入；
 * 現在的瀏覽器會擋跨網域的登入資料，登入網域跟 App 網域不同時，導回來會拿不到登入結果。
 * 讓登入流程走 App 自己的網址（authDomain = App 網域）就沒有跨網域問題。
 * 參考：https://firebase.google.com/docs/auth/web/redirect-best-practices（做法 3）
 *
 * 目標網域取自環境變數 FIREBASE_AUTH_PROXY_TARGET，沒設定時用 VITE_FIREBASE_AUTH_DOMAIN。
 */
const PASS_HEADERS = ['content-type', 'cache-control', 'expires', 'last-modified', 'etag', 'location', 'content-security-policy', 'x-frame-options', 'cross-origin-opener-policy']

export default async function handler(req, res) {
    const target = process.env.FIREBASE_AUTH_PROXY_TARGET || process.env.VITE_FIREBASE_AUTH_DOMAIN || ''
    if (!/^[a-z0-9-]+\.(firebaseapp\.com|web\.app)$/i.test(target)) {
        res.status(500).send('Firebase auth proxy is not configured')
        return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.status(405).send('Method not allowed')
        return
    }
    const url = new URL(req.url || '/', 'http://localhost')
    const path = String((req.query && req.query.path) || url.searchParams.get('path') || '')
    if (!/^[A-Za-z0-9._/-]*$/.test(path) || path.includes('..')) {
        res.status(400).send('Bad path')
        return
    }
    url.searchParams.delete('path')
    const query = url.searchParams.toString()
    const upstream = `https://${target}/__/auth/${path}${query ? '?' + query : ''}`

    const r = await fetch(upstream, {
        method: req.method,
        headers: {
            accept: req.headers.accept || '*/*',
            'accept-language': req.headers['accept-language'] || '',
            'user-agent': req.headers['user-agent'] || ''
        },
        redirect: 'manual'
    })
    res.status(r.status)
    for (const h of PASS_HEADERS) {
        const v = r.headers.get(h)
        if (v) res.setHeader(h, v)
    }
    if (req.method === 'HEAD') {
        res.end()
        return
    }
    res.send(Buffer.from(await r.arrayBuffer()))
}
