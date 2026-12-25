/**
 * 氣象警報：直接讀日本氣象廳網站的公開資料，不用金鑰。
 * 座標只在這台裝置上比對，傳出去的只有「要哪個縣的檔案」。
 */
import { JMA, alertsIn, areasAt, isStale, nearAreas, officeOf, type JmaAlert, type JmaAreaTable, type JmaBox, type JmaShape } from '../../shared/jma.js'

export interface AlertArea { code: string; name: string; office: string }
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

/** 日本大概的範圍；明顯不在的不用下載對照表 */
const maybeJapan = (p: { lat: number; lng: number }) => p.lat > 20 && p.lat < 46 && p.lng > 122.8 && p.lng < 154.5

async function findAreas(p: { lat: number; lng: number }): Promise<AlertArea[]> {
    if (!maybeJapan(p)) return []
    const boxes = await getOnce<Record<string, JmaBox>>('common/const/class20relm.json')
    const near = nearAreas(boxes, p.lat, p.lng)
    if (!near.length) return []
    const [table, ...shapes] = await Promise.all([
        getOnce<JmaAreaTable>('common/const/area.json'),
        ...near.map(k => getOnce<JmaShape>(`common/const/geojson/class20s/${k}.json`)),
    ])
    const codes = areasAt(Object.fromEntries(near.map((k, i) => [k, shapes[i]])), p.lat, p.lng)
    return codes.map(code => {
        const office = officeOf(table, code)
        if (!office) throw new Error('jma area')
        return { code, office, name: table.class20s?.[code]?.name || boxes[code].name }
    })
}

export async function fetchAlerts(points: { lat: number; lng: number }[], now = Date.now()): Promise<AlertResult> {
    const saved = loadSaved(), places: AlertResult['places'] = {}
    let failed = false, fresh = false
    await Promise.all([...new Map(points.map(p => [pointKey(p), p]))].map(async ([key, p]) => {
        const hit = saved[key]
        if (hit && now - hit.at < KEEP_MS) { places[key] = hit.areas; return }
        try {
            places[key] = await findAreas(p)
            saved[key] = { at: now, areas: places[key] }
            fresh = true
        } catch {
            failed = true
        }
    }))
    if (fresh) save(saved)

    const areas = [...new Map(Object.values(places).flat().map(a => [a.code, a])).values()]
    if (!areas.length) return { places, areas: [], failed, at: now }

    const offices = [...new Set(areas.map(a => a.office))]
    const [time, ...files] = await Promise.all([
        getJson<{ latestControlDatetime?: string }>('warning/data/r8/map_time.json').catch(() => null),
        ...offices.map(o => getJson<unknown>(`warning/data/r8/${o}.json`).catch(() => null)),
    ])
    if (isStale(time, now)) failed = true
    const out = areas.flatMap((a): AreaAlerts[] => {
        const alerts = alertsIn(files[offices.indexOf(a.office)], a.code)
        if (!alerts) { failed = true; return [] }
        return [{ ...a, alerts }]
    })
    return { places, areas: out, failed, at: now }
}
