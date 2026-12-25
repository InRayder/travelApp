/**
 * 兩點之間步行、開車的實際路線（分鐘數、公里數、道路線形）。
 *
 * 試作版用 OpenStreetMap 德國分會（FOSSGIS）的公開 OSRM 服務：免費、不用金鑰，
 * 但只適合少量使用（每秒最多 1 次），正式版再換成有額度的服務。只送出兩個座標。
 * 沒有大眾運輸：電車、公車用 googleTransitUrl 開 Google 地圖查。
 */
import { isRoughPoint } from '../utils/gmapsPoint'
import type { Event, Transport } from '../stores/types'
import { distanceKm } from './tripCheck'

export type RouteMode = 'walk' | 'drive'
export interface LatLng { lat: number; lng: number }
export interface Route {
    minutes: number
    km: number
    /** [緯度, 經度] */
    path: [number, number][]
}

const HOST = 'https://routing.openstreetmap.de'
const PROFILE: Record<RouteMode, string> = { walk: 'routed-foot', drive: 'routed-car' }
/** 直線距離超過就不查：走路走不到，開車也不會這樣排 */
const MAX_KM: Record<RouteMode, number> = { walk: 15, drive: 500 }
const CACHE_KEY = 'route-cache-v1'
const CACHE_LIMIT = 150
const TIMEOUT_MS = 10_000
/** 公開服務規定每秒最多 1 次 */
let gapMs = 1100
export const setRouteGapForTest = (ms: number) => { gapMs = ms }

/** 有座標才算得出路線 */
export function pointOf(e?: { lat?: number; lng?: number } | null): LatLng | null {
    return e && Number.isFinite(e.lat) && Number.isFinite(e.lng) ? { lat: e.lat!, lng: e.lng! } : null
}

/** 這種交通方式要用哪種實際道路；電車、船、飛機沒有 */
export function routeModeOf(type?: Transport['type']): RouteMode | null {
    if (type === 'walk') return 'walk'
    return type === 'drive' || type === 'taxi' ? 'drive' : null
}

/** 前往這站的交通只有一段步行或開車時，地圖才能畫整段實際道路 */
export function legRouteMode(e: Event): RouteMode | null {
    return e.transports?.length === 1 ? routeModeOf(e.transports[0].type) : null
}

const round = (n: number) => n.toFixed(5)
const keyOf = (mode: RouteMode, a: LatLng, b: LatLng) => `${mode}:${round(a.lat)},${round(a.lng)}:${round(b.lat)},${round(b.lng)}`

function readCache(): Record<string, Route> {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}
    } catch {
        return {}
    }
}

function writeCache(key: string, route: Route) {
    const entries = Object.entries(readCache()).filter(([k]) => k !== key)
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries([...entries.slice(1 - CACHE_LIMIT), [key, route]])))
    } catch {
        // 空間不足就不存，下次再查
    }
}

/** 登出時清掉：裡面有走過的座標，不留給下一個用這個瀏覽器的人 */
export const clearRouteCache = () => localStorage.removeItem(CACHE_KEY)

async function request(mode: RouteMode, a: LatLng, b: LatLng): Promise<Route> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
        // 短程要貼著巷子走；長程用簡化線形，避免一次下載上千個點
        const overview = (distanceKm(a, b) || 0) < 5 ? 'full' : 'simplified'
        const points = `${round(a.lng)},${round(a.lat)};${round(b.lng)},${round(b.lat)}`
        const res = await fetch(`${HOST}/${PROFILE[mode]}/route/v1/driving/${points}?overview=${overview}&geometries=geojson`, { signal: controller.signal })
        if (!res.ok) throw new Error(`路線查詢失敗：${res.status}`)
        const r = (await res.json())?.routes?.[0]
        if (!r || !Array.isArray(r.geometry?.coordinates)) throw new Error('找不到路線')
        return {
            minutes: Math.max(1, Math.round(r.duration / 60)),
            km: Math.round(r.distance / 10) / 100,
            path: r.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]),
        }
    } finally {
        clearTimeout(timer)
    }
}

const pending = new Map<string, Promise<Route | null>>()
let queue: Promise<unknown> = Promise.resolve()
let lastAt = 0

/** 查實際路線；查過的直接用這台裝置存的結果。太遠、查不到、沒網路時回傳 null */
export function getRoute(mode: RouteMode, a: LatLng, b: LatLng): Promise<Route | null> {
    const straight = distanceKm(a, b)
    if (straight == null || straight > MAX_KM[mode] || straight < 0.02) return Promise.resolve(null)
    const key = keyOf(mode, a, b)
    const cached = readCache()[key]
    if (cached) return Promise.resolve(cached)
    const running = pending.get(key)
    if (running) return running
    const job = queue.then(async () => {
        const wait = lastAt + gapMs - Date.now()
        if (wait > 0) await new Promise(r => setTimeout(r, wait))
        lastAt = Date.now()
        try {
            const route = await request(mode, a, b)
            writeCache(key, route)
            return route
        } catch (e) {
            console.warn('查不到實際路線', e)
            return null
        }
    }).finally(() => pending.delete(key))
    pending.set(key, job)
    queue = job
    return job
}

export const formatKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} 公尺` : `${km.toFixed(1)} 公里`)

/** 開 Google 地圖查大眾運輸，起點終點都帶好 */
export function googleTransitUrl(from: Partial<Event>, to: Partial<Event>): string {
    const place = (e: Partial<Event>) => {
        const p = pointOf(e)
        return encodeURIComponent(p && !isRoughPoint(e) ? `${p.lat},${p.lng}` : e.location || e.title || '')
    }
    return `https://www.google.com/maps/dir/?api=1&origin=${place(from)}&destination=${place(to)}&travelmode=transit`
}
