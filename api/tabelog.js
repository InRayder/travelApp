/**
 * /api/tabelog?q=店名：去 Tabelog 用店名搜尋，回傳前幾筆店家（網址、店名、地區）。
 * 需要登入，避免被當成公開代理。解析在 _lib/tabelogCore.js。
 */
import { overLimit } from './_lib/dailyLimit.js'
import { parseResults, searchUrl, TABELOG_UA } from './_lib/tabelogCore.js'

const MAX_BYTES = 1_500_000

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    const header = String(req.headers.authorization || '')
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) return res.status(401).json({ error: 'unauthenticated', message: '請先登入' })
    let user, db
    try {
        const { getAdmin } = await import('./_lib/firebaseAdmin.js')
        const admin = getAdmin()
        user = await admin.verifyIdToken(token)
        db = admin.db
    } catch {
        return res.status(401).json({ error: 'unauthenticated', message: '登入已過期，請重新登入' })
    }

    const q = String(req.query?.q || '').trim().slice(0, 60)
    if (!q) return res.status(400).json({ error: 'bad_query', message: '沒有店名' })

    if (await overLimit(db, user.uid, 'tabelog')) return res.status(429).json({ error: 'quota', message: '今天查太多店家了，明天再試' })

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 7000)
    try {
        const page = await fetch(searchUrl(q), {
            signal: controller.signal,
            headers: { 'User-Agent': TABELOG_UA, 'Accept': 'text/html', 'Accept-Language': 'ja,zh-TW;q=0.8,en;q=0.6' },
        })
        if (!page.ok) return res.status(200).json({ results: [], error: `status_${page.status}` })
        const html = (await page.text()).slice(0, MAX_BYTES)
        return res.status(200).json({ results: parseResults(html) })
    } catch (e) {
        return res.status(200).json({ results: [], error: e?.name === 'AbortError' ? 'timeout' : 'fetch_failed' })
    } finally {
        clearTimeout(timer)
    }
}
