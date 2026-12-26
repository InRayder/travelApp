/**
 * 捷運路網：從行程的交通段，找出搭哪一條線、在哪站上下車、中間沿著哪段軌道。
 * 行程只記了路線名稱；備註有寫「博多 → 天神」就照寫的，沒寫就找那條線上離兩站最近的車站。
 */
import { METRO_CITIES, type MetroCity } from '../data/metro'
import type { Transport } from '../stores/types'
import { distanceKm } from '../services/tripCheck'

/** [緯度, 經度] */
export type Pt = [number, number]
export interface MetroStation { name: string; at: Pt }
export interface MetroLine {
    code: string
    name: string
    aliases: string[]
    color: string
    path: Pt[]
    stations: MetroStation[]
}
export interface MetroRide {
    line: MetroLine
    from: MetroStation
    to: MetroStation
    path: Pt[]
    minutes: number | null
    /** 上下車站是照距離猜的 */
    guessed: boolean
}

/** 離車站超過這個距離，就不猜是從那站上下車 */
const MAX_WALK_KM = 2
/** 兩條線的車站在這個距離內可以轉乘（天神和天神南約 460 公尺） */
const TRANSFER_KM = 0.6

const km = (a: Pt, b: Pt) => distanceKm({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] })!

const cache = new Map<string, Promise<MetroLine[]>>()
export function loadMetro(city: MetroCity): Promise<MetroLine[]> {
    if (!cache.has(city.id)) {
        cache.set(city.id, city.load().catch(e => {
            cache.delete(city.id)
            console.warn('捷運路網載入失敗', e)
            return []
        }))
    }
    return cache.get(city.id)!
}

const inBox = ([s, w, n, e]: MetroCity['box'], [lat, lng]: Pt) => lat >= s && lat <= n && lng >= w && lng <= e
/** 兩點都在路網範圍附近的城市（機場、郊區的站可能在範圍外一點） */
export const metroCityOf = (a: Pt, b: Pt): MetroCity | null =>
    METRO_CITIES.find(({ box: [s, w, n, e] }) => [a, b].every(p => inBox([s - 0.02, w - 0.02, n + 0.02, e + 0.02], p))) ?? null

/** 日文漢字和繁體、全形半形、大小寫當成一樣 */
const VARIANTS: Record<string, string> = { 薬: '藥', 呉: '吳', 県: '縣', 庁: '廳', 号: '號', 鉄: '鐵', 桜: '櫻', 沢: '澤', 駅: '站', 渋: '澀', 浜: '濱', 横: '橫', 広: '廣', 蔵: '藏', 斎: '齋' }
const norm = (s: string) => [...s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')].map(c => VARIANTS[c] ?? c).join('')

/** 這段交通搭的是哪條線；沒寫、對不到、或一格寫了好幾條時回傳 null */
export function lineOf(t: Transport, lines: MetroLine[]): MetroLine | null {
    if ((t.type !== 'public' && t.type !== 'express') || !t.line) return null
    const text = norm(t.line)
    const hits = lines.filter(l => [l.name, ...l.aliases].some(n => text.includes(norm(n))))
    return hits.length === 1 ? hits[0] : null
}

/** 備註或路線寫了「博多 → 中洲川端」時，照寫的上下車 */
function writtenStops(t: Transport, line: MetroLine): [MetroStation, MetroStation] | null {
    for (const raw of [t.note, t.line]) {
        const parts = norm(raw || '').split(/→|->|—>|~|～|到/)
        if (parts.length !== 2) continue
        // 名稱長的先比，「天神南」才不會被當成「天神」
        const byLength = [...line.stations].sort((a, b) => b.name.length - a.name.length)
        const [from, to] = parts.map(p => byLength.find(s => p.includes(norm(s.name))))
        if (from && to && from !== to) return [from, to]
    }
    return null
}

const nearest = (line: MetroLine, p: Pt): MetroStation | null => {
    const s = line.stations.reduce((best, x) => (km(x.at, p) < km(best.at, p) ? x : best))
    return km(s.at, p) <= MAX_WALK_KM ? s : null
}

/** 軌道上從 a 站到 b 站的那一段 */
export function slicePath(path: Pt[], a: Pt, b: Pt): Pt[] {
    const at = (p: Pt) => path.reduce((best, q, i) => (km(q, p) < km(path[best], p) ? i : best), 0)
    const i = at(a), j = at(b)
    const part = path.slice(Math.min(i, j), Math.max(i, j) + 1)
    return i <= j ? part : part.reverse()
}

const clock = (s?: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s || '')
    return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
function minutesOf(t: Transport): number | null {
    if (t.duration) return t.duration
    const dep = clock(t.dep), arr = clock(t.arr)
    return dep == null || arr == null || dep === arr ? null : (arr - dep + 1440) % 1440
}

/**
 * 從 a 到 b 的交通裡，搭捷運的每一段。
 * 中間還搭了別的車（公車、JR）就不畫：不知道在哪裡換車，畫了會誤導。最多算一次轉乘。
 */
export function findRides(transports: Transport[] | undefined, a: Pt, b: Pt, lines: MetroLine[]): MetroRide[] {
    const legs = (transports || []).filter(t => t.type !== 'walk')
    if (!legs.length || legs.length > 2) return []
    const on = legs.map(t => lineOf(t, lines))
    if (on.some(l => !l)) return []
    const written = legs.map((t, i) => writtenStops(t, on[i]!))

    const stops = legs.map((_, i) => written[i] ?? [i === 0 ? nearest(on[i]!, a) : null, i === legs.length - 1 ? nearest(on[i]!, b) : null] as (MetroStation | null)[])
    if (legs.length === 2 && (!stops[0][1] || !stops[1][0])) {
        const [start, end] = [stops[0][0], stops[1][1]]
        if (!start || !end || on[0] === on[1]) return []
        let best = Infinity
        for (const x of stops[0][1] ? [stops[0][1]] : on[0]!.stations) {
            for (const y of stops[1][0] ? [stops[1][0]] : on[1]!.stations) {
                const walk = km(x.at, y.at)
                if (walk > TRANSFER_KM) continue
                // 走路轉乘比坐車累，多算幾倍
                const cost = km(start.at, x.at) + walk * 4 + km(y.at, end.at)
                if (cost < best) { best = cost; stops[0] = [start, x]; stops[1] = [y, end] }
            }
        }
        if (best === Infinity) return []
    }
    if (stops.some(([from, to]) => !from || !to || from === to)) return []
    return stops.map(([from, to], i) => ({
        line: on[i]!, from: from!, to: to!, path: slicePath(on[i]!.path, from!.at, to!.at), minutes: minutesOf(legs[i]), guessed: !written[i],
    }))
}

/** 這一段在地圖上的說明 */
export const rideLabel = (r: MetroRide) => (r.minutes ? `${r.line.name}・${r.minutes} 分` : r.line.name)
