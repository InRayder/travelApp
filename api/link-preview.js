/**
 * /api/link-preview?url=…：分享進 App 時讀連結的標題與說明（需要登入，避免被當成公開代理）。
 * 實作重點在 _lib/linkPreviewCore.js；這裡處理驗證、逾時、轉址與大小上限。
 */
import { lookup } from 'node:dns/promises'
import { checkUrl, resolvesPublic, parseMeta, looksLikeLoginWall, youtubeOembedUrl, MAX_BYTES, UA } from './_lib/linkPreviewCore.js'
import { overLimit } from './_lib/dailyLimit.js'

async function readLimited(res) {
    const reader = res.body?.getReader?.()
    if (!reader) return (await res.text()).slice(0, MAX_BYTES)
    const chunks = []
    let size = 0
    while (size < MAX_BYTES) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        size += value.length
    }
    reader.cancel().catch(() => {})
    return new TextDecoder('utf-8').decode(Buffer.concat(chunks.map(c => Buffer.from(c))).subarray(0, MAX_BYTES))
}

/** 自己跟轉址，每一跳都重新檢查網址 */
async function fetchChecked(url, signal) {
    let current = url
    for (let i = 0; i < 4; i++) {
        if (!await resolvesPublic(current, lookup)) throw new Error('blocked')
        const res = await fetch(current, { redirect: 'manual', signal, headers: { 'User-Agent': UA, 'Accept': 'text/html,application/json;q=0.9', 'Accept-Language': 'zh-TW,zh;q=0.9,ja;q=0.8,en;q=0.7' } })
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
            const next = checkUrl(new URL(res.headers.get('location'), current).toString())
            if (!next) throw new Error('redirect_blocked')
            current = next
            continue
        }
        return { res, url: current }
    }
    throw new Error('too_many_redirects')
}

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

    const target = checkUrl(req.query?.url)
    if (!target) return res.status(400).json({ error: 'bad_url', message: '這個網址不能讀取' })

    if (await overLimit(db, user.uid, 'link')) return res.status(429).json({ error: 'quota', message: '今天讀太多連結了，明天再試' })

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6000)
    try {
        const oembed = youtubeOembedUrl(target)
        if (oembed) {
            const r = await fetch(oembed, { signal: controller.signal, headers: { 'User-Agent': UA } })
            if (r.ok) {
                const j = await r.json()
                return res.status(200).json({ title: String(j.title || '').slice(0, 200), description: j.author_name ? `YouTube 頻道：${String(j.author_name).slice(0, 60)}` : '', siteName: 'YouTube', image: '', loginWall: false })
            }
        }
        const { res: page, url } = await fetchChecked(target, controller.signal)
        const type = page.headers.get('content-type') || ''
        if (!page.ok || !/html/i.test(type)) return res.status(200).json({ title: '', description: '', siteName: '', image: '', loginWall: false })
        const meta = parseMeta(await readLimited(page))
        return res.status(200).json({ ...meta, loginWall: looksLikeLoginWall(url, meta) })
    } catch (e) {
        return res.status(200).json({ title: '', description: '', siteName: '', image: '', loginWall: false, error: String(e?.name === 'AbortError' ? 'timeout' : 'fetch_failed') })
    } finally {
        clearTimeout(timer)
    }
}
