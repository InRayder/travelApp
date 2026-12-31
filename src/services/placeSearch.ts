/**
 * 搜尋地點：找出名稱和經緯度，不用 AI。
 * 用 OpenStreetMap 的 Nominatim 公開服務：免費、不用金鑰，但規定每秒最多 1 次、
 * 不能邊打字邊搜，所以一定要按下搜尋才查，查過的這次打開就不再問。只送出搜尋的字和這趟的國家、範圍。
 * https://operations.osmfoundation.org/policies/nominatim/
 */
import { parseLatLngFromMapsUrl } from '../utils/eventForm'
import { cleanEntry, isLatin, latin, type EntryStay } from '../utils/visitJapan'
import { distanceKm } from './tripCheck'

export interface FoundPlace { name: string; address: string; lat: number; lng: number }

const HOST = 'https://nominatim.openstreetmap.org/search'
const TIMEOUT_MS = 10_000
let gapMs = 1100
export const setSearchGapForTest = (ms: number) => { gapMs = ms }
let lastAt = 0
const cache = new Map<string, FoundPlace[]>()
export const clearSearchCacheForTest = () => cache.clear()

/** 「33.59, 130.42」或 Google 地圖網址裡的經緯度；不是就回傳 null */
export function pointFromText(text: string): { lat: number; lng: number } | null {
    const m = /^(-?\d{1,2}\.\d+)\s*[,，\s]\s*(-?\d{1,3}\.\d+)$/.exec(text.trim())
    const p = m ? { lat: Number(m[1]), lng: Number(m[2]) } : /^https?:/i.test(text.trim()) ? parseLatLngFromMapsUrl(text.trim()) : null
    return p && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 ? p : null
}

/** 當地寫法的店名和地址（給司機看的大字卡）。sure：用店名找到的；false 是只照座標查到附近的地址 */
export interface LocalPlace { name: string; addr: string; sure: boolean }

/** 照那個國家的寫法排地址。查到的常常沒有門牌，所以只當草稿，要請使用者核對 */
export function localAddr(r: any, lang: string): string {
    const a = r?.address || {}, full = String(r?.display_name || '')
    if (a.country_code === 'jp' && lang === 'ja') {
        const town = a.quarter || a.neighbourhood || ''
        // 「中洲」和「中洲五丁目」兩層都有時，用比較細的那層
        const block = [a.neighbourhood, a.administrative].find(x => x && town && x !== town && String(x).startsWith(town))
        return [a.province || a.state, a.city || a.town || a.village || a.county, a.suburb || a.city_district, block || town, a.house_number].filter(Boolean).join('')
    }
    if (a.country_code === 'kr' && lang === 'ko') {
        return [a.city || a.province || a.state, a.borough || a.county, a.road || a.quarter, a.house_number].filter(Boolean).join(' ')
    }
    const name = String(r?.name || '')
    return full.split(', ').filter(x => x && x !== name && x !== a.country).join(', ')
}

/** 用店名找，找不到就照座標查附近；named：用店名找到的 */
async function lookUp(q: string, lang: string, ctx: Ctx, more: Record<string, string> = {}): Promise<{ r: any; named: boolean } | null> {
    const params = { format: 'jsonv2', addressdetails: '1', 'accept-language': lang, ...more }
    const url = (path: string, own: Record<string, string>) => {
        const u = new URL(path, HOST)
        Object.entries({ ...params, ...own }).forEach(([k, v]) => u.searchParams.set(k, v))
        return u
    }
    const near = ctx.near
    const country: Record<string, string> = ctx.country && /^[a-z]{2}$/.test(ctx.country) ? { countrycodes: ctx.country } : {}
    for (const v of searchVariants(q.trim().slice(0, 100), ctx.country).slice(0, 2)) {
        // 有座標就只認附近 1 公里內的，免得拿到別家同名的店
        const box: Record<string, string> = near ? { bounded: '1', viewbox: [near.lng - .01, near.lat + .009, near.lng + .01, near.lat - .009].map(n => n.toFixed(4)).join(',') } : {}
        const list = await get(url('search', { ...country, ...box, q: v, limit: '1' }), ctx.signal)
        const r = Array.isArray(list) ? list[0] : null
        if (r?.name) return { r, named: true }
    }
    if (!near) return null
    return { r: await get(url('reverse', { lat: String(near.lat), lon: String(near.lng), zoom: '18' }), ctx.signal), named: false }
}

export async function findLocal(q: string, lang: string, ctx: Ctx): Promise<LocalPlace | null> {
    const hit = await lookUp(q, lang, ctx)
    if (!hit) return null
    const addr = localAddr(hit.r, lang).slice(0, 160)
    if (hit.named) return { name: String(hit.r.name).slice(0, 60), addr, sure: true }
    return addr ? { name: '', addr, sure: false } : null
}

/**
 * 日本住宿的英文資料，填 Visit Japan Web 用。
 * 地圖上的門牌常常少一段（1-19-1 只有 1），看起來對其實是錯的，所以地址只給到丁目，最後留「-」請使用者自己補。
 */
export async function findEntry(q: string, ctx: Ctx): Promise<{ entry: EntryStay; sure: boolean } | null> {
    const hit = await lookUp(q, 'en', { ...ctx, country: 'jp' }, { extratags: '1' })
    const a = hit?.r?.address
    if (!hit || a?.country_code !== 'jp') return null
    const tags = hit.r.extratags || {}, ascii = (s: unknown) => { const t = latin(String(s || '')); return isLatin(t) ? t : '' }
    const town = ascii([a.neighbourhood, a.administrative, a.quarter].find(x => /\d/.test(x || '')) || a.quarter || a.neighbourhood).replace(/\s*-?CHOME$/, '')
    const entry = cleanEntry({
        zip: String(a.postcode || ''), addr: town ? (/\d$/.test(town) ? `${town}-` : town) : '',
        name: hit.named ? ascii(hit.r.name) : '', tel: String(tags.phone || tags['contact:phone'] || '').split(';')[0],
    })
    // 沒用店名找到的：電話是別人的，郵遞區號差一條街就不一樣，都留給使用者填
    if (!hit.named) entry.tel = entry.zip = ''
    return entry.zip || entry.addr ? { entry, sure: hit.named } : null
}

interface Ctx { country?: string; near?: { lat: number; lng: number } | null; signal?: AbortSignal }

/** 日本的地名用日文漢字登記，台灣習慣的寫法常找不到 */
const KANJI_FROM = '滿澤廣櫻國圓瀧驛濱壽藏寶靈嚴淺榮舊鐵燒麵縣區應齋邊澀關學會樂淨傳圖豐萬黑德鹽條氣'
const KANJI_TO = '満沢広桜国円滝駅浜寿蔵宝霊厳浅栄旧鉄焼麺県区応斎辺渋関学会楽浄伝図豊万黒徳塩条気'
const toKanji = (s: string) => [...s].map(c => { const i = KANJI_FROM.indexOf(c); return i < 0 ? c : KANJI_TO[i] }).join('')

/** 原本的字找不到時換個寫法：日文漢字，再來只留店名（「一蘭 本社総本店」→「一蘭」） */
export function searchVariants(q: string, country?: string): string[] {
    const local = country === 'jp' ? toKanji(q) : q
    const base = local.replace(/\s*(総本店|本社|本店)/g, '').trim().split(/\s+/)[0]
    return [...new Set([q, local, ...(base.length > 1 ? [base] : [])])]
}

/** 附近找不到就換寫法再找，最多問 3 次；都沒有才列遠的 */
export async function searchPlaces(query: string, ctx: Ctx = {}): Promise<FoundPlace[]> {
    const q = query.trim().slice(0, 100)
    if (!q) return []
    const near = ctx.near
    const isNear = (x: FoundPlace) => !near || distanceKm(near, x)! <= 80
    let far: FoundPlace[] = []
    for (const [i, v] of searchVariants(q, ctx.country).entries()) {
        // 換過寫法的字比較短，只在附近找，免得列出別的城市的同名店
        const out = await ask(v, ctx, i > 0)
        if (out.some(isNear)) return [...out.filter(isNear), ...out.filter(x => !isNear(x))]
        if (!far.length) far = out
    }
    return far
}

async function ask(q: string, ctx: Ctx, onlyNear: boolean): Promise<FoundPlace[]> {
    const u = new URL(HOST)
    const params: Record<string, string> = { format: 'jsonv2', q, limit: '8', 'accept-language': 'zh-TW,zh,ja,en' }
    if (ctx.country && /^[a-z]{2}$/.test(ctx.country)) params.countrycodes = ctx.country
    // 這趟的城市附近優先，遠的也找得到
    if (ctx.near) params.viewbox = [ctx.near.lng - .7, ctx.near.lat + .6, ctx.near.lng + .7, ctx.near.lat - .6].map(n => n.toFixed(2)).join(',')
    if (ctx.near && onlyNear) params.bounded = '1'
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v))
    const key = u.search
    const hit = cache.get(key)
    if (hit) return hit
    const raw = await get(u, ctx.signal)
    const out: FoundPlace[] = []
    for (const r of Array.isArray(raw) ? raw : []) {
        const lat = Number(r?.lat), lng = Number(r?.lon), address = String(r?.display_name || '')
        const name = String(r?.name || address.split(',')[0] || '').trim()
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue
        // 同一個地方常有好幾筆（建築、入口、公車站）
        if (out.some(x => x.name === name && distanceKm(x, { lat, lng })! < .3)) continue
        out.push({ name: name.slice(0, 60), address: address.slice(0, 120), lat, lng })
    }
    cache.set(key, out)
    return out
}

/** 排隊問 Nominatim，每秒最多一次 */
async function get(u: URL, signal?: AbortSignal): Promise<any> {
    const wait = lastAt + gapMs - Date.now()
    lastAt = Date.now() + Math.max(0, wait)
    if (wait > 0) await new Promise(r => setTimeout(r, wait))
    const controller = new AbortController()
    const stop = () => controller.abort()
    signal?.addEventListener('abort', stop)
    if (signal?.aborted) stop()
    const timer = setTimeout(stop, TIMEOUT_MS)
    try {
        const res = await fetch(u.toString(), { signal: controller.signal })
        if (!res.ok) throw new Error(`搜尋失敗：${res.status}`)
        return await res.json()
    } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', stop)
    }
}
