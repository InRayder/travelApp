/**
 * 搜尋地點：找出名稱和經緯度，不用 AI。
 * 用 OpenStreetMap 的 Nominatim 公開服務：免費、不用金鑰，但規定每秒最多 1 次、
 * 不能邊打字邊搜，所以一定要按下搜尋才查，查過的這次打開就不再問。只送出搜尋的字和這趟的國家、範圍。
 * https://operations.osmfoundation.org/policies/nominatim/
 */
import { parseLatLngFromMapsUrl } from '../utils/eventForm'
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
    const wait = lastAt + gapMs - Date.now()
    lastAt = Date.now() + Math.max(0, wait)
    if (wait > 0) await new Promise(r => setTimeout(r, wait))
    const controller = new AbortController()
    const stop = () => controller.abort()
    ctx.signal?.addEventListener('abort', stop)
    if (ctx.signal?.aborted) stop()
    const timer = setTimeout(stop, TIMEOUT_MS)
    try {
        const res = await fetch(u.toString(), { signal: controller.signal })
        if (!res.ok) throw new Error(`搜尋失敗：${res.status}`)
        const raw = await res.json()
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
    } finally {
        clearTimeout(timer)
        ctx.signal?.removeEventListener('abort', stop)
    }
}
