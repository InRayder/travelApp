/** 年度回顧的地圖：哪些國家要塗亮、畫面要框住哪裡。純函式，畫圖在 components/passport/yearDraw.ts */
import type { YearTrip } from './yearRecap'

/** 國碼 → 色塊；每塊是 [經度, 緯度, 經度, 緯度…]。格式見 scripts/build-world.mjs */
export type World = Record<string, number[][]>
export interface Spot { lat: number; lng: number }
export interface MapFrame { lng: number; lat: number; w: number; h: number }

export const decodeWorld = (raw: Record<string, number[][]>): World => Object.fromEntries(Object.entries(raw).map(([id, rings]) => [id, rings.map(r => {
    const o: number[] = []
    let x = 0, y = 0
    for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push(x / 100, y / 100) }
    return o
})]))

/** 這個點在不在這個國家：在裡面，或離海岸不到半度（港口、小島） */
export function isIn(p: Spot, rings: number[][]): boolean {
    return rings.some(r => {
        let inside = false, near = false
        for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
            const x = r[i], y = r[i + 1], a = r[j], b = r[j + 1]
            if (y > p.lat !== b > p.lat && p.lng < (a - x) * (p.lat - y) / (b - y) + x) inside = !inside
            if (Math.abs(x - p.lng) < .5 && Math.abs(y - p.lat) < .5) near = true
        }
        return inside || near
    })
}

/** 去過的國家。護照有寫國家就用寫的（路過的機場不算），沒寫才用位置找 */
export function visitedOf(trips: YearTrip[], world: World): { ids: string[]; spots: Spot[] } {
    const ids = new Set<string>()
    for (const { entry: e } of trips) {
        if (world[e.country]) ids.add(e.country)
        else for (const p of e.path) { const id = Object.keys(world).find(k => isIn(p, world[k])); if (id) ids.add(id) }
    }
    return { ids: [...ids], spots: trips.flatMap(t => t.entry.path).filter(p => [...ids].some(id => isIn(p, world[id]))) }
}

/** 很大的國家、海外領地只看去過的附近 */
const NEAR = { lng: 13, lat: 10 }
/** 至少看得到這麼寬，旁邊的國家才會出現 */
const MIN_LAT = 9

/** 畫面要框住的範圍：去過的國家都放得下，四周留一點看得到鄰居。經度可能超過 180，畫的時候要跟著轉 */
export function frameOf(world: World, ids: string[], spots: Spot[], ratio: number): MapFrame | null {
    const boxes: [number, number, number, number][] = []
    for (const id of ids) {
        const mine = spots.filter(p => isIn(p, world[id]))
        const rings = world[id].map(r => {
            const xs = r.filter((_, i) => !(i % 2)), ys = r.filter((_, i) => i % 2)
            return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        })
        // 沒有位置的就看最大那塊的中間（資料裡最大的排第一）
        const at = mine.length ? mine : [{ lng: (rings[0][0] + rings[0][1]) / 2, lat: (rings[0][2] + rings[0][3]) / 2 }]
        for (const p of at) for (const [a, b, c, d] of rings) {
            const x0 = Math.max(a, p.lng - NEAR.lng), x1 = Math.min(b, p.lng + NEAR.lng), y0 = Math.max(c, p.lat - NEAR.lat), y1 = Math.min(d, p.lat + NEAR.lat)
            if (x0 < x1 && y0 < y1) boxes.push([x0, x1, y0, y1])
        }
        for (const p of mine) boxes.push([p.lng, p.lng, p.lat, p.lat])
    }
    if (!boxes.length) return null
    // 地球是圓的：從最空的那一段切開，日本和美國才不會繞一大圈
    const mid = (b: number[]) => (((b[0] + b[1]) / 2) % 360 + 360) % 360, order = boxes.map(mid).sort((a, b) => a - b)
    let cut = order[0], gap = 0
    order.forEach((v, i) => { const next = order[(i + 1) % order.length] + (i + 1 < order.length ? 0 : 360); if (next - v > gap) { gap = next - v; cut = next % 360 } })
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const b of boxes) {
        const m = mid(b), to = m < cut - 1e-9 ? m + 360 : m, half = (b[1] - b[0]) / 2
        x0 = Math.min(x0, to - half); x1 = Math.max(x1, to + half); y0 = Math.min(y0, b[2]); y1 = Math.max(y1, b[3])
    }
    const lat = (y0 + y1) / 2, k = Math.cos(lat * Math.PI / 180)
    const h = Math.max(MIN_LAT, (y1 - y0) * 1.22, (x1 - x0) * k / ratio * 1.2)
    // 很大的範圍不要露出一大片北極、南極
    const top = 84 - h / 2, bottom = h / 2 - 60
    return { lng: (x0 + x1) / 2, lat: top < bottom ? (top + bottom) / 2 : Math.min(top, Math.max(bottom, lat)), w: h * ratio / k, h }
}
