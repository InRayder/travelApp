/**
 * AI 自己寫的網址常常是照網站規則猜的，點進去找不到頁面。
 * 真的打得開的是 Google 搜尋回傳的來源，所以只用 AI 寫的網址認「是哪個網站」，給人點的一律用來源連結。
 */
import type { Grounding } from '../../shared/grounding'

export interface SourcePage { url: string; host: string }

const SUFFIX = new Set(['com', 'co', 'net', 'ne', 'org', 'or', 'gov', 'go', 'lg', 'edu', 'ac', 'info', 'biz', 'travel', 'tw', 'jp', 'kr', 'hk', 'th', 'sg', 'my', 'vn', 'cn', 'uk', 'fr', 'de', 'it', 'es', 'us', 'eu', 'io', 'me'])
/** esunbank.com、event.esunbank.com.tw 都是 esunbank */
function brandOf(host: string): string {
    const parts = host.toLowerCase().split('.').filter(Boolean)
    while (parts.length > 1 && SUFFIX.has(parts[parts.length - 1])) parts.pop()
    return parts[parts.length - 1] || ''
}

/** 來源的網站：Google 給的標題通常就是網域；連結本身是轉址，看不出來 */
function hostOfSource(s: { url: string; title: string }): string {
    const title = s.title.trim().toLowerCase().replace(/^www\./, '')
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(title)) return title
    const host = new URL(s.url).hostname.replace(/^www\./, '')
    return host.endsWith('google.com') ? '' : host
}

/** 這次搜尋真的讀過、又跟 AI 寫的網址同一個網站的頁面，最多 3 個 */
export function pagesFor(aiUrls: unknown[], grounding: Grounding | null | undefined): SourcePage[] {
    const out: SourcePage[] = []
    for (const raw of aiUrls) {
        let brand = ''
        try { brand = brandOf(new URL(String(raw ?? '')).hostname) } catch { continue }
        for (const s of grounding?.sources || []) {
            const host = hostOfSource(s)
            if (host && brandOf(host) === brand && !out.some(p => p.url === s.url)) out.push({ url: s.url, host })
        }
    }
    return out.slice(0, 3)
}
