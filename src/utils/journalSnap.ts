/** 手札的對齊輔助：參考線、格點、角度、尺（純計算） */
import { PAGE_H, PAGE_W } from './journal'

export interface Box { x: number; y: number; hw: number; hh: number }
export interface Grid { x: [number, number] | null; y: [number, number] }

/** 紙上的格子：[第一條在哪, 間隔] */
export const gridOf = (paper: string): Grid => (paper === 'line' ? { x: null, y: [47, 48] } : paper === 'dot' || paper === 'night' ? { x: [15, 30], y: [15, 30] } : { x: [0, 30], y: [0, 30] })
export const toGrid = (v: number, g: [number, number] | null) => (g ? Math.round((v - g[0]) / g[1]) * g[1] + g[0] : v)

/** 轉過的東西，外框在紙上佔多大（一半的寬高） */
export function halfBox(w: number, h: number, deg: number): [number, number] {
    const a = deg * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a))
    return [(w * c + h * s) / 2, (w * s + h * c) / 2]
}
/** 角度很接近 0、45、90… 就吸過去 */
export function snapAngle(r: number, tol = 3, step = 45): number {
    const to = Math.round(r / step) * step
    return Math.abs(r - to) < tol ? to : r
}

const MARGIN = 40
interface Hit { v: number; line: number | null }
function axis(c: number, h: number, page: number, others: [number, number][], tol: number): Hit | null {
    let best: (Hit & { d: number }) | null = null
    const test = (mine: number, line: number) => { const d = Math.abs(line - mine); if (d <= tol && (!best || d < best.d - .01)) best = { v: c + line - mine, line, d } }
    test(c, page / 2)
    for (const e of [-h, h]) for (const m of [MARGIN, page - MARGIN]) test(c + e, m)
    for (const [oc, oh] of others) {
        test(c, oc)
        for (const e of [-h, h]) for (const f of [-oh, oh]) test(c + e, oc + f)
    }
    return best
}
/**
 * 拖曳中的東西要放在哪：先看參考線（紙的中間、邊、別的東西的中間和邊），沒有就看格點。
 * gx、gy 是要畫出來的參考線
 */
export function snapBox(b: Box, others: Box[], o: { guides: boolean; grid: Grid | null; tol: number }): { x: number; y: number; gx: number | null; gy: number | null } {
    const X = o.guides ? axis(b.x, b.hw, PAGE_W, others.map(q => [q.x, q.hw]), o.tol) : null, Y = o.guides ? axis(b.y, b.hh, PAGE_H, others.map(q => [q.y, q.hh]), o.tol) : null
    const g = o.grid, left = b.x - b.hw, edge = b.y + (g?.x ? -b.hh : b.hh) // 橫線紙：東西的底坐在線上
    return {
        x: X ? X.v : g?.x ? b.x + toGrid(left, g.x) - left : b.x,
        y: Y ? Y.v : g ? b.y + toGrid(edge, g.y) - edge : b.y,
        gx: X ? X.line : null, gy: Y ? Y.line : null,
    }
}

export type AlignTo = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
/** 圈起來的幾樣東西排整齊，回傳每一樣新的位置 */
export function alignBoxes(l: Box[], to: AlignTo): Box[] {
    const x0 = Math.min(...l.map(b => b.x - b.hw)), x1 = Math.max(...l.map(b => b.x + b.hw)), y0 = Math.min(...l.map(b => b.y - b.hh)), y1 = Math.max(...l.map(b => b.y + b.hh))
    return l.map(b => {
        switch (to) {
            case 'left': return { ...b, x: x0 + b.hw }
            case 'center': return { ...b, x: (x0 + x1) / 2 }
            case 'right': return { ...b, x: x1 - b.hw }
            case 'top': return { ...b, y: y0 + b.hh }
            case 'middle': return { ...b, y: (y0 + y1) / 2 }
            case 'bottom': return { ...b, y: y1 - b.hh }
        }
    })
}

// ---- 尺 ----
export interface Ruler { x: number; y: number; /** 角度 */ a: number }
export const RULER_W = 620
export const RULER_H = 84
/** 紙上的一點，沿著尺（u）和離尺中線多遠（v） */
export function onRuler(r: Ruler, p: [number, number]): [number, number] {
    const a = r.a * Math.PI / 180, dx = p[0] - r.x, dy = p[1] - r.y
    return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)]
}
export function fromRuler(r: Ruler, [u, v]: [number, number]): [number, number] {
    const a = r.a * Math.PI / 180
    return [r.x + u * Math.cos(a) - v * Math.sin(a), r.y + u * Math.sin(a) + v * Math.cos(a)]
}
/** 下筆的地方在尺的哪裡：body 是要搬尺，1、-1 是貼著哪一邊畫 */
export function rulerSpot(r: Ruler, p: [number, number], reach = 30): 'body' | 1 | -1 | null {
    const [u, v] = onRuler(r, p), h = RULER_H / 2
    if (Math.abs(u) > RULER_W / 2) return null
    if (Math.abs(v) <= h - 14) return 'body'
    return Math.abs(v) <= h + reach ? (v > 0 ? 1 : -1) : null
}
