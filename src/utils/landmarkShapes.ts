/**
 * AI 畫的景點圖：只收「座標＋顏色編號」，在 200×200 的框裡用平塗色塊拼出來。
 *
 * AI 的回答和景點名稱都不可信（名稱可能是旅伴打的、匯入的），所以不收 SVG、HTML 或顏色字串，
 * 這裡逐一檢查成數字，超出範圍就拉回來，畫面只用 canvas 畫，不會有東西被當成程式執行。
 */
export const LANDMARK_COLORS = [
    { name: '朱紅', hex: '#C8432F' },
    { name: '奶白', hex: '#F7EDD8' },
    { name: '深灰藍', hex: '#3C515C' },
    { name: '木頭褐', hex: '#7A553D' },
    { name: '松綠', hex: '#3F7359' },
    { name: '湖藍', hex: '#4F93A0' },
    { name: '金黃', hex: '#E2A63C' },
    { name: '石灰', hex: '#B7AE9F' },
    { name: '粉紅', hex: '#E79AAE' },
    { name: '墨黑', hex: '#263038' },
] as const

export interface LandmarkShape {
    t: 'poly' | 'rect' | 'ellipse'
    /** poly：x,y 交錯；rect：x,y,寬,高；ellipse：圓心 x,y、半徑 rx,ry */
    p: number[]
    /** LANDMARK_COLORS 的第幾個 */
    c: number
}

export interface Landmark {
    /** 景點名稱（行程裡的那一站） */
    place: string
    /** 第幾天（從 0 開始） */
    day: number
    shapes: LandmarkShape[]
}

/** 每趟存在這台裝置的 key；刪行程、登出時一起清掉 */
export const LANDMARK_KEY_PREFIX = 'easy_trip_landmarks_v1:'

export const LANDMARK_LIMITS = { count: 4, shapes: 60, points: 48, minShapes: 4 } as const

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(200, Math.max(0, v)) * 10) / 10 : null)

export function cleanShapes(raw: unknown): LandmarkShape[] {
    const out: LandmarkShape[] = []
    for (const s of Array.isArray(raw) ? raw.slice(0, LANDMARK_LIMITS.shapes) : []) {
        const t = s?.t
        if (t !== 'poly' && t !== 'rect' && t !== 'ellipse') continue
        const p = Array.isArray(s.p) ? s.p.slice(0, LANDMARK_LIMITS.points).map(num) : []
        if (p.some((v: number | null) => v == null)) continue
        if (t === 'poly' ? p.length < 6 || p.length % 2 : p.length !== 4 || !p[2] || !p[3]) continue
        const c = Number.isInteger(s.c) && s.c >= 0 && s.c < LANDMARK_COLORS.length ? s.c : 7
        out.push({ t, p, c })
    }
    return out
}

/** 圖形放大到剛好站滿框、底邊貼地，AI 畫得太小或飄在半空也沒關係 */
export function fitShapes(shapes: LandmarkShape[]): LandmarkShape[] {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    const grow = (x: number, y: number) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    for (const s of shapes) {
        if (s.t === 'poly') for (let i = 0; i < s.p.length; i += 2) grow(s.p[i], s.p[i + 1])
        else if (s.t === 'rect') { grow(s.p[0], s.p[1]); grow(s.p[0] + s.p[2], s.p[1] + s.p[3]) }
        else { grow(s.p[0] - s.p[2], s.p[1] - s.p[3]); grow(s.p[0] + s.p[2], s.p[1] + s.p[3]) }
    }
    if (!(x1 > x0) || !(y1 > y0)) return []
    const k = Math.min(190 / (x1 - x0), 190 / (y1 - y0))
    const dx = 100 - ((x0 + x1) / 2) * k, dy = 197 - y1 * k
    const r = (v: number) => Math.round(v * 10) / 10
    return shapes.map(s => ({
        ...s,
        p: s.t === 'poly' ? s.p.map((v, i) => r(v * k + (i % 2 ? dy : dx))) : [r(s.p[0] * k + dx), r(s.p[1] * k + dy), r(s.p[2] * k), r(s.p[3] * k)],
    }))
}

/** 檢查一整份（AI 剛回的，或存在手機裡的）；places 是行程上真的有的站 → 第幾天 */
export function cleanLandmarks(raw: unknown, places: Map<string, number>): Landmark[] {
    const out: Landmark[] = []
    for (const l of Array.isArray(raw) ? raw : []) {
        const place = typeof l?.place === 'string' ? l.place.trim() : ''
        const day = places.get(place)
        if (day == null || out.some(x => x.day === day)) continue
        const shapes = fitShapes(cleanShapes(l.shapes))
        if (shapes.length < LANDMARK_LIMITS.minShapes) continue
        out.push({ place, day, shapes })
        if (out.length >= LANDMARK_LIMITS.count) break
    }
    return out
}
