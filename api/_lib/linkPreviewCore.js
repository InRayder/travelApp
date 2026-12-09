/**
 * 分享進 App 的連結預覽：讀網頁的標題與說明（og:title、og:description…），讓 AI 判斷有東西可看。
 * 只接受一般網址（http/https、網域名稱、預設埠），不接受 IP、localhost 等內部位址。
 */

export const MAX_BYTES = 600_000
export const UA = 'EasyTripLinkPreview/1.0 (+https://github.com/InRayder/travelApp)'

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/

/** 檢查網址能不能抓；可以就回傳 URL，不行回傳 null */
export function checkUrl(raw) {
    let u
    try { u = new URL(String(raw || '').trim()) } catch { return null }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (u.username || u.password) return null
    if (u.port && u.port !== '80' && u.port !== '443') return null
    const host = u.hostname.toLowerCase()
    if (!host.includes('.') || IPV4.test(host) || host.startsWith('[') || host.includes(':')) return null
    if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp)$/.test(host)) return null
    return u
}

export function isInstagram(u) {
    return /(^|\.)instagram\.com$|(^|\.)instagr\.am$/i.test(u.hostname)
}

export function youtubeOembedUrl(u) {
    if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(u.hostname)) return ''
    return `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u.toString())}`
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
export function decodeEntities(s) {
    return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
        const k = e.toLowerCase()
        if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16))
        if (k.startsWith('#')) return String.fromCodePoint(parseInt(k.slice(1), 10))
        return ENTITIES[k] ?? m
    })
}

const clean = (s, max) => decodeEntities(s).replace(/\s+/g, ' ').trim().slice(0, max)

/** 從 HTML 讀出標題、說明、站名、圖片 */
export function parseMeta(html) {
    const head = String(html || '').slice(0, MAX_BYTES)
    const metas = {}
    for (const tag of head.match(/<meta\b[^>]*>/gi) || []) {
        const key = (tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1]
        const content = (tag.match(/\bcontent\s*=\s*"([^"]*)"/i) || tag.match(/\bcontent\s*=\s*'([^']*)'/i) || [])[1]
        if (key && content !== undefined && !(key.toLowerCase() in metas)) metas[key.toLowerCase()] = content
    }
    const titleTag = (head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''
    return {
        title: clean(metas['og:title'] || metas['twitter:title'] || titleTag, 200),
        description: clean(metas['og:description'] || metas['twitter:description'] || metas['description'] || '', 1000),
        siteName: clean(metas['og:site_name'] || '', 60),
        image: /^https:\/\//.test(metas['og:image'] || '') ? clean(metas['og:image'], 500) : ''
    }
}

/** IG 等需要登入的網站：沒拿到貼文內容 */
export function looksLikeLoginWall(u, meta) {
    if (!isInstagram(u)) return false
    const t = (meta.title || '').toLowerCase()
    return !meta.description || t === 'instagram' || /login|log in|登入/.test(t)
}
