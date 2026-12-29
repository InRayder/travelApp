/**
 * 氣象警報：直接讀日本氣象廳網站的公開資料，不用金鑰。
 * 座標只在這台裝置上比對，傳出去的只有「要哪個縣的檔案」。
 */
import { JMA, areaAlerts, findAreas, type JmaAlert, type JmaArea } from '../../shared/jma.js'

export type AlertArea = JmaArea
export interface AreaAlerts extends AlertArea { alerts: JmaAlert[] }
export interface AlertResult {
    /** 每個座標（pointKey）對到哪些市町村；空的是不在日本，沒有這個 key 是沒查到 */
    places: Record<string, AlertArea[]>
    areas: AreaAlerts[]
    /** 有地方沒查到：不能說沒有警報 */
    failed: boolean
    at: number
}

export const pointKey = (p: { lat: number; lng: number }) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`

const KEY = 'easy_trip_jma_areas_v1'
/** 市町村偶爾會合併，對照結果一個月重查一次 */
const KEEP_MS = 30 * 24 * 60 * 60_000
const MAX_KEPT = 300

type Saved = Record<string, { at: number; areas: AlertArea[] }>
function loadSaved(): Saved {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || '{}')
        return v && typeof v === 'object' ? v : {}
    } catch {
        return {}
    }
}
function save(map: Saved) {
    const list = Object.entries(map).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_KEPT)
    try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(list))) } catch { /* 存不下就下次再比對 */ }
}

async function getJson<T>(path: string): Promise<T> {
    const c = new AbortController(), timer = setTimeout(() => c.abort(), 12_000)
    try {
        const res = await fetch(`${JMA}/${path}`, { signal: c.signal })
        if (!res.ok) throw new Error(`jma ${res.status}`)
        return await res.json() as T
    } finally {
        clearTimeout(timer)
    }
}

/** 對照表不太會變，這次開 App 期間只抓一次；失敗的不留 */
const once = new Map<string, Promise<unknown>>()
function getOnce<T>(path: string): Promise<T> {
    if (!once.has(path)) once.set(path, getJson(path).catch(e => { once.delete(path); throw e }))
    return once.get(path) as Promise<T>
}

export async function fetchAlerts(points: { lat: number; lng: number }[], now = Date.now()): Promise<AlertResult> {
    const saved = loadSaved(), places: AlertResult['places'] = {}
    let failed = false, fresh = false
    await Promise.all([...new Map(points.map(p => [pointKey(p), p]))].map(async ([key, p]) => {
        const hit = saved[key]
        if (hit && now - hit.at < KEEP_MS) { places[key] = hit.areas; return }
        try {
            places[key] = await findAreas(p, getOnce)
            saved[key] = { at: now, areas: places[key] }
            fresh = true
        } catch {
            failed = true
        }
    }))
    if (fresh) save(saved)

    const areas = [...new Map(Object.values(places).flat().map(a => [a.code, a])).values()]
    const found = await areaAlerts(areas, getJson, now)
    return { places, areas: found.areas, failed: failed || found.failed, at: now }
}
