/**
 * 攻略封面圖：攻略沒有圖時，從免費、免金鑰的圖庫找一張。
 *
 * 來源（依序）：
 * 1. 維基百科（中文 → 目的地語言 → 英文）條目的代表圖（pageimages）
 * 2. Wikimedia Commons 的照片搜尋
 * 都是 MediaWiki API，加 origin=* 就能從瀏覽器直接呼叫，不需要金鑰、不經過我們的伺服器。
 * 結果（含找不到）會快取在裝置上，同一個景點不會一直重查。
 */

export interface ImageCandidate {
    url: string
    /** 來源說明，例如「維基百科：太宰府天滿宮」 */
    credit: string
    /** 原始頁面（給使用者看授權） */
    page: string
}

const CACHE_KEY = 'easy_trip_guide_images_v1'
const MISS_TTL = 7 * 24 * 60 * 60 * 1000
const WIDTH = 800

type Cache = Record<string, { at: number; list: ImageCandidate[] }>

function readCache(): Cache {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}
    } catch {
        return {}
    }
}

function writeCache(c: Cache) {
    try {
        const keys = Object.keys(c)
        // 最多留 300 筆
        if (keys.length > 300) keys.sort((a, b) => c[a].at - c[b].at).slice(0, keys.length - 300).forEach(k => delete c[k])
        localStorage.setItem(CACHE_KEY, JSON.stringify(c))
    } catch { /* 存不下就算了 */ }
}

async function getJson(url: string, signal?: AbortSignal): Promise<any> {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
}

const pagesOf = (data: any): any[] =>
    Object.values(data?.query?.pages || {}).sort((a: any, b: any) => (a.index ?? 0) - (b.index ?? 0))

/** 維基百科條目的代表圖 */
export async function searchWikipedia(query: string, lang: string, signal?: AbortSignal): Promise<ImageCandidate[]> {
    const u = new URL(`https://${lang}.wikipedia.org/w/api.php`)
    Object.entries({
        action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: query, gsrlimit: '5',
        prop: 'pageimages', piprop: 'thumbnail', pithumbsize: String(WIDTH),
    }).forEach(([k, v]) => u.searchParams.set(k, v))
    const data = await getJson(u.toString(), signal)
    return pagesOf(data)
        .filter(p => p?.thumbnail?.source && !/\.svg/i.test(p.thumbnail.source))
        .map(p => ({ url: p.thumbnail.source, credit: `維基百科：${p.title}`, page: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.title)}` }))
}

/** Wikimedia Commons 的照片 */
export async function searchCommons(query: string, signal?: AbortSignal): Promise<ImageCandidate[]> {
    const u = new URL('https://commons.wikimedia.org/w/api.php')
    Object.entries({
        action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: `${query} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '6',
        prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: String(WIDTH),
    }).forEach(([k, v]) => u.searchParams.set(k, v))
    const data = await getJson(u.toString(), signal)
    return pagesOf(data)
        .map(p => ({ p, info: p?.imageinfo?.[0] }))
        .filter(({ info }) => info?.thumburl && /^image\/(jpeg|png|webp)$/.test(info.mime || 'image/jpeg'))
        .map(({ p, info }) => ({ url: info.thumburl, credit: `Wikimedia Commons：${String(p.title).replace(/^File:/, '')}`, page: info.descriptionurl || 'https://commons.wikimedia.org' }))
}

/** 景點名稱常見寫法：「太宰府天滿宮（Dazaifu）」→ 也試括號外、括號內 */
export function queryVariants(title: string, place?: string): string[] {
    const t = title.trim()
    const outside = t.replace(/[（(].*?[）)]/g, '').trim()
    const inside = (/[（(](.+?)[）)]/.exec(t)?.[1] || '').trim()
    const city = (place || '').split(/[・·,，]/)[0].trim()
    return [...new Set([outside || t, inside, city && outside ? `${outside} ${city}` : ''].filter(q => q && q.length >= 2))]
}

/**
 * 找候選圖（最多 8 張，第一張最適合）。
 * @param lang 目的地語言的主要代碼（ja、ko…），用來多查一個語言的維基百科
 */
export async function findGuideImages(title: string, opts: { place?: string; lang?: string; signal?: AbortSignal; useCache?: boolean } = {}): Promise<ImageCandidate[]> {
    const key = `${title}|${opts.place || ''}`
    const cache = readCache()
    const hit = cache[key]
    if (opts.useCache !== false && hit && (hit.list.length || Date.now() - hit.at < MISS_TTL)) return hit.list

    const langs = [...new Set(['zh', opts.lang && opts.lang !== 'zh' ? opts.lang : '', 'en'].filter(Boolean))]
    const queries = queryVariants(title, opts.place)
    const out: ImageCandidate[] = []
    const add = (list: ImageCandidate[]) => list.forEach(c => { if (!out.some(o => o.url === c.url)) out.push(c) })
    for (const lang of langs) {
        for (const q of queries) {
            try { add((await searchWikipedia(q, lang, opts.signal)).slice(0, 2)) } catch (e) { if (opts.signal?.aborted) throw e }
            if (out.length >= 3) break
        }
        if (out.length >= 3) break
    }
    for (const q of queries.slice(0, 2)) {
        if (out.length >= 8) break
        try { add(await searchCommons(q, opts.signal)) } catch (e) { if (opts.signal?.aborted) throw e }
    }
    const list = out.slice(0, 8)
    cache[key] = { at: Date.now(), list }
    writeCache(cache)
    return list
}
