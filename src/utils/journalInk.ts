/**
 * 手札的筆：每一種筆怎麼畫、怎麼擦掉一部分、停住時變成直線或圖形（純計算）。
 * 筆跡一律存中心線 d，花樣是畫的時候才算；沒更新的 App 看不懂花樣，也還是一條同色的線。
 */
import { newId, place, scalePath, strokePath, type InkBrush, type InkPattern, type ItemOf, type JournalItem } from './journal'
import type { Shape } from './journalDraw'

export type Pt = [number, number]
export type InkItem = ItemOf<'ink'>
export interface InkStyle { color: string; size: number; hl?: boolean; b?: InkBrush; pat?: InkPattern }

export const HL_SIZE = 26
const r1 = (v: number) => Math.round(v * 10) / 10
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** 有粗細變化的筆：每一點都存自己的粗細 */
export const hasWidth = (b?: InkBrush) => b === 'fountain' || b === 'pencil'

// ---- 粗細 ----
/** 觸控筆的力道變成粗細倍率 */
export const pressWidth = (p: number) => .35 + 1.3 * clamp(p, 0, 1) ** .8
/** 沒有力道的手指和滑鼠：寫得快就細一點。v 是每毫秒幾點 */
export const speedWidth = (v: number) => clamp(1.35 - v * .32, .5, 1.35)
/** 鉛筆斜著拿就變寬，像用側面塗；tilt 是離垂直幾度 */
export const tiltWidth = (tilt: number) => 1 + clamp((tilt - 35) / 35, 0, 1) * 2.6

// ---- 中心線 ----
export interface Line { p: Pt[]; w: number[] | null }
export const polyPath = (p: Pt[]) => (p.length < 2 ? strokePath(p) : p.map((q, i) => `${i ? 'L' : 'M'}${r1(q[0])} ${r1(q[1])}`).join(''))

/** 路徑拆成一點一點的（只有 M、Q、L） */
export function flatten(d: string, ws?: number[]): Line {
    const p: Pt[] = []
    for (const m of d.matchAll(/([MLQ])([^MLQ]*)/g)) {
        const n = (m[2].match(/-?\d+(?:\.\d+)?/g) || []).map(Number), a = p[p.length - 1]
        if (m[1] !== 'Q' || !a) { if (n.length > 1) p.push([n[n.length - 2], n[n.length - 1]]); continue }
        const c: Pt = [n[0], n[1]], e: Pt = [n[2], n[3]], k = clamp(Math.ceil((dist(a, c) + dist(c, e)) / 4), 1, 60)
        for (let i = 1; i <= k; i++) {
            const t = i / k, u = 1 - t
            p.push([u * u * a[0] + 2 * u * t * c[0] + t * t * e[0], u * u * a[1] + 2 * u * t * c[1] + t * t * e[1]])
        }
    }
    return { p, w: ws && ws.length === p.length ? ws.map(v => v / 100) : null }
}

/** 拿掉幾乎在同一條線上的點，存起來才不會太大 */
export function simplify(l: Line, tol: number, size = 0): Line {
    const { p, w } = l, n = p.length
    if (n < 3) return l
    const keep = new Uint8Array(n), stack: [number, number][] = [[0, n - 1]]
    keep[0] = keep[n - 1] = 1
    for (let s = stack.pop(); s; s = stack.pop()) {
        const [a, b] = s, A = p[a], dx = p[b][0] - A[0], dy = p[b][1] - A[1], q = dx * dx + dy * dy
        let far = 0, at = -1
        for (let i = a + 1; i < b; i++) {
            const t = q ? clamp(((p[i][0] - A[0]) * dx + (p[i][1] - A[1]) * dy) / q, 0, 1) : 0
            const e = Math.hypot(p[i][0] - A[0] - dx * t, p[i][1] - A[1] - dy * t) + (w ? Math.abs(w[i] - w[a] - (w[b] - w[a]) * t) * size / 4 : 0)
            if (e > far) { far = e; at = i }
        }
        if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]) }
    }
    return { p: p.filter((_, i) => keep[i]), w: w && w.filter((_, i) => keep[i]) }
}

/** 花樣最遠會超出中心線多少 */
const reach = (s: InkStyle) => (s.b === 'trail' ? glyphSize(s.size) : s.b === 'outline' ? s.size * 1.4 : s.b === 'pencil' ? s.size * 1.8 : s.size)

/** 中心線變成手札裡的一樣東西，位置放在筆跡的正中間 */
function toItem(d: (c: Pt) => string, p: Pt[], ws: number[] | null, s: InkStyle, o = 0): InkItem {
    const pad = reach(s)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const c: Pt = [(x0 + x1) / 2, (y0 + y1) / 2]
    return place({
        t: 'ink', d: d(c), color: s.color, size: s.size, bw: Math.round(x1 - x0 + pad * 2), bh: Math.round(y1 - y0 + pad * 2),
        ...(s.hl ? { hl: true } : {}), ...(s.b ? { b: s.b } : {}), ...(s.b === 'trail' ? { pat: s.pat || 'star' } : {}),
        ...(ws ? { ws: ws.map(v => Math.round(v * 100)) } : {}), ...(o ? { o: Math.round(o) } : {}),
    }, c[0], c[1]) as InkItem
}
const shift = (p: Pt[], c: Pt) => p.map(q => [q[0] - c[0], q[1] - c[1]] as Pt)

/** 順著手的曲線，粗細跟著每一點走 */
function smooth(p: Pt[], w: number[]): Line {
    if (p.length < 3) return { p, w }
    const out: Line = { p: [p[0]], w: [w[0]] }
    for (let i = 1; i < p.length - 1; i++) {
        const a = out.p[out.p.length - 1], wa = out.w![out.w!.length - 1], c = p[i], e: Pt = [(c[0] + p[i + 1][0]) / 2, (c[1] + p[i + 1][1]) / 2], we = (w[i] + w[i + 1]) / 2
        const k = clamp(Math.ceil((dist(a, c) + dist(c, e)) / 3), 1, 40)
        for (let j = 1; j <= k; j++) {
            const t = j / k, u = 1 - t
            out.p.push([u * u * a[0] + 2 * u * t * c[0] + t * t * e[0], u * u * a[1] + 2 * u * t * c[1] + t * t * e[1]])
            out.w!.push(wa + (we - wa) * t)
        }
    }
    out.p.push(p[p.length - 1])
    out.w!.push(w[w.length - 1])
    return out
}

/** 寫完一筆。sharp：已經變成直線或圖形，轉角不要磨圓 */
export function inkOf(p: Pt[], w: number[], s: InkStyle, sharp = false): InkItem {
    if (p.length < 2) p = [p[0], [p[0][0] + .1, p[0][1] + .1]]
    if (hasWidth(s.b)) {
        const ws = p.map((_, i) => w[Math.min(i, w.length - 1)] ?? 1), l = simplify(sharp ? { p, w: ws } : smooth(p, ws), .12, s.size)
        return toItem(c => polyPath(shift(l.p, c)), l.p, l.w, s)
    }
    return toItem(c => (sharp ? polyPath : strokePath)(shift(p, c)), p, null, s)
}

// ---- 畫出來 ----
export const glyphSize = (size: number) => 10 + size * 2
const GRID: Record<InkPattern, { d: string; line?: boolean; dot?: boolean }> = (() => {
    const at = (r: number, a: number) => `${r1(r * Math.cos(a) * 50) / 50} ${r1(r * Math.sin(a) * 50) / 50}`, up = -Math.PI / 2, T = Math.PI * 2
    const star = Array.from({ length: 10 }, (_, i) => `${i ? 'L' : 'M'}${at(i % 2 ? .24 : .52, up + i * T / 10)}`).join('')
    const petal = (a: number) => `M0 0C${at(.22, a - .9)} ${at(.5, a - .72)} ${at(.53, a - .2)}L${at(.45, a)}L${at(.53, a + .2)}C${at(.5, a + .72)} ${at(.22, a + .9)} 0 0`
    return {
        star: { d: `${star}Z` },
        heart: { d: 'M0 .44C-.6 .06 -.5 -.42 -.22 -.42C-.08 -.42 0 -.32 0 -.22C0 -.32 .08 -.42 .22 -.42C.5 -.42 .6 .06 0 .44Z' },
        sakura: { d: Array.from({ length: 5 }, (_, i) => petal(up + i * T / 5)).join(''), dot: true },
        // 阿琵的腳印：前面三根腳趾、後面一根，朝著走的方向（往右）
        foot: { d: 'M-.14 0L.5 0M-.14 0L.32 -.36M-.14 0L.32 .36M-.14 0L-.32 0', line: true },
    }
})()
/** 圖案搬到線上的一點：放大、轉向、移動（數字一定是 x、y 輪流） */
function stampPath(d: string, x: number, y: number, k: number, a: number): string {
    const c = Math.cos(a) * k, s = Math.sin(a) * k
    return d.replace(/(-?\d*\.?\d+)[ ,](-?\d*\.?\d+)/g, (_, u, v) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`)
}

/** 沿著線每隔一段走一步；from 是這條線從第幾點開始算 */
function walk(p: Pt[], step: number, from: number, fn: (at: Pt, angle: number, n: number) => void) {
    // 整齊的圖形頭尾相接，最後一步離第一步太近就不踩，才不會疊在一起
    const ring = p.length > 3 && dist(p[0], p[p.length - 1]) < .5, end = from + p.reduce((m, q, i) => m + (i ? dist(p[i - 1], q) : 0), 0), stop = ring ? end - step * .6 : end
    let gone = from, n = Math.ceil(from / step)
    for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], l = dist(a, b)
        while (l && n * step <= Math.min(gone + l, stop)) {
            const t = (n * step - gone) / l
            // 手畫的點很密，方向看前後一小段才不會亂轉；直的一長段（方形的邊）就照那一段，不能看到轉角後面去
            let u = a, v = b
            if (l < step * .5) {
                for (let k = i - 2; k >= 0 && dist(p[k], a) < step * .5; k--) u = p[k]
                for (let k = i + 1; k < p.length && dist(p[k], b) < step * .5; k++) v = p[k]
            }
            fn([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], Math.atan2(v[1] - u[1], v[0] - u[0]), n)
            n++
        }
        gone += l
    }
}

/** 有粗細的線：每一點一個圓，中間補滿。方向要一致，疊在一起才不會破洞 */
function ribbon({ p, w }: Line, size: number): string {
    let d = ''
    p.forEach((q, i) => {
        const r = Math.max(.4, r1((w ? w[i] : 1) * size / 2)) // 先取整數位再乘二，圓才不會鼓出來
        d += `M${r1(q[0] - r)} ${r1(q[1])}a${r} ${r} 0 1 0 ${r1(r * 2)} 0a${r} ${r} 0 1 0 ${-r1(r * 2)} 0Z`
        if (!i) return
        const a = p[i - 1], l = dist(a, q), ra = Math.max(.4, (w ? w[i - 1] : 1) * size / 2)
        if (l < .05) return
        const nx = -(q[1] - a[1]) / l, ny = (q[0] - a[0]) / l
        d += `M${r1(a[0] + nx * ra)} ${r1(a[1] + ny * ra)}L${r1(q[0] + nx * r)} ${r1(q[1] + ny * r)}L${r1(q[0] - nx * r)} ${r1(q[1] - ny * r)}L${r1(a[0] - nx * ra)} ${r1(a[1] - ny * ra)}Z`
    })
    return d
}
/** 把線往旁邊推一點，k 是粗細的幾分之幾 */
const beside = ({ p, w }: Line, size: number, k: number): Pt[] => p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = dist(a, b) || 1, o = k * size * (w ? w[i] : 1)
    return [q[0] - (b[1] - a[1]) / l * o, q[1] + (b[0] - a[0]) / l * o]
})

export type Look = InkStyle & { d: string; ws?: number[]; o?: number }
export function inkShapes(i: Look): Shape[] {
    const { color, size, o = 0 } = i, line = (d: string, stroke: string, w: number, more = {}): Shape => ({ p: 'path', d, stroke, w, ...more })
    switch (i.b) {
        case 'fountain': return [{ p: 'path', d: ribbon(flatten(i.d, i.ws), size), fill: color, nz: true }]
        case 'pencil': {
            // 淡淡一層，加上幾條斷斷續續的細線，看起來像紙的顆粒
            const l = flatten(i.d, i.ws), w = l.w?.length ? l.w.reduce((a, b) => a + b, 0) / l.w.length : 1
            return [
                { p: 'path', d: ribbon(l, size), fill: color, nz: true, a: .3 },
                ...[-.44, -.3, -.15, 0, .15, .3, .44].map((k, n) => line(polyPath(beside(l, size, k)), color, r1(Math.max(.7, size * .13 * w)), { a: .5, dash: [[7, 2, 3, 3], [4, 3, 9, 2], [11, 2, 5, 3], [3, 2, 6, 4], [8, 4, 2, 2]][n % 5], off: r1(o + n * 5) })),
            ]
        }
        case 'dash': return [line(i.d, color, size, { dash: [r1(size * 1.6 + 4), r1(size * 1.9 + 5)], off: o })]
        case 'outline': return [line(i.d, '#00000026', r1(size * 2.3 + 2.5)), line(i.d, '#fff', r1(size * 2.3)), line(i.d, color, size)]
        case 'rainbow': {
            const { p } = flatten(i.d), out: Shape[] = []
            let run: Pt[] = [p[0]], gone = o, hue = Math.floor(gone / 5)
            const put = () => { if (run.length > 1) out.push(line(polyPath(run), `hsl(${hue * 4 % 360} 78% 60%)`, size)) }
            for (let n = 1; n < p.length; n++) {
                // 直線和方形的一邊只有頭尾兩點，切成小段才會漸漸變色
                const a = p[n - 1], b = p[n], l = dist(a, b), cut = Math.max(1, Math.ceil(l / 5))
                for (let k = 1; k <= cut; k++) {
                    const q: Pt = [a[0] + (b[0] - a[0]) * k / cut, a[1] + (b[1] - a[1]) * k / cut]
                    gone += l / cut
                    run.push(q)
                    if (Math.floor(gone / 5) !== hue || (n === p.length - 1 && k === cut)) { put(); run = [q]; hue = Math.floor(gone / 5) }
                }
            }
            return out
        }
        case 'trail': {
            const g = GRID[i.pat || 'star'], k = glyphSize(size), foot = !!g.line
            let d = '', dots = ''
            walk(flatten(i.d).p, k * (foot ? .95 : 1.2), o, ([x, y], a, n) => {
                // 腳印左右輪流，其他的輪流轉一點、大小差一點，比較像手貼的
                if (foot) d += stampPath(g.d, x - Math.sin(a) * k * (n % 2 ? .34 : -.34), y + Math.cos(a) * k * (n % 2 ? .34 : -.34), k * .8, a)
                else d += stampPath(g.d, x, y, k * [1, .78, .92][n % 3], [-.2, .25, 0, .4][n % 4])
                if (g.dot) dots += `M${r1(x - k * .02)} ${r1(y)}L${r1(x + k * .02)} ${r1(y)}`
            })
            if (!d) return []
            return foot ? [line(d, color, r1(Math.max(1.6, k * .11)))] : [{ p: 'path', d, fill: color, nz: true }, ...(dots ? [line(dots, '#ffffffcc', r1(k * .2))] : [])]
        }
    }
    return [line(i.d, color, size)]
}
/** 一筆在紙上的樣子，拉長過的照比例拉 */
export const itemShapes = (i: InkItem): Shape[] => inkShapes({ ...i, d: stretched(i) })
const stretched = (i: InkItem) => (i.w || i.h ? scalePath(i.d, (i.w ?? i.bw) / i.bw, (i.h ?? i.bh) / i.bh) : i.d)

// ---- 橡皮擦 ----
const lines = new WeakMap<InkItem, { k: string; l: Line }>()
/** 這一筆的中心線（自己的座標，已經算進拉長） */
function lineOf(i: InkItem): Line {
    const k = `${i.w}|${i.h}|${i.d}`
    let c = lines.get(i)
    if (c?.k !== k) lines.set(i, c = { k, l: flatten(stretched(i), i.ws) })
    return c.l
}
/** 紙上的一點換成這一筆自己的座標 */
function inside(i: InkItem, p: Pt): Pt {
    const a = -i.r * Math.PI / 180, dx = p[0] - i.x, dy = p[1] - i.y
    return [(dx * Math.cos(a) - dy * Math.sin(a)) / i.s, (dx * Math.sin(a) + dy * Math.cos(a)) / i.s]
}
function outside(i: InkItem, q: Pt): Pt {
    const a = i.r * Math.PI / 180
    return [i.x + (q[0] * Math.cos(a) - q[1] * Math.sin(a)) * i.s, i.y + (q[0] * Math.sin(a) + q[1] * Math.cos(a)) * i.s]
}
/** 這一筆經過的點，紙的座標 */
export const inkPoints = (i: InkItem): Pt[] => lineOf(i).p.map(q => outside(i, q))
/** 看得到的線有多粗的一半；圖案筆照圖案的大小 */
const half = (i: InkItem) => (i.b === 'trail' ? glyphSize(i.size) * .4 : i.size / 2)
const near = (i: InkItem, q: Pt, r: number) => {
    const w = (i.w ?? i.bw) / 2 + r, h = (i.h ?? i.bh) / 2 + r
    return Math.abs(q[0]) <= w && Math.abs(q[1]) <= h
}

export function inkHit(i: InkItem, at: Pt, radius: number): boolean {
    const q = inside(i, at), r = radius / i.s + half(i)
    if (!near(i, q, r)) return false
    const { p } = lineOf(i)
    return p.some((b, n) => {
        const a = p[Math.max(0, n - 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l, 0, 1) : 0
        return Math.hypot(a[0] + dx * t - q[0], a[1] + dy * t - q[1]) <= r
    })
}

/** 擦掉圓圈碰到的部分，剩下的變成幾筆。沒碰到回傳 null，全部擦掉回傳空的 */
export function cutInk(i: InkItem, at: Pt, radius: number): InkItem[] | null {
    if (!inkHit(i, at, radius)) return null
    const q = inside(i, at), r = radius / i.s + half(i), { p, w } = lineOf(i), runs: (Line & { o: number })[] = []
    let run: (Line & { o: number }) | null = null, gone = i.o || 0
    const put = (a: number, t: number) => {
        const b = Math.min(a + 1, p.length - 1), pt: Pt = [p[a][0] + (p[b][0] - p[a][0]) * t, p[a][1] + (p[b][1] - p[a][1]) * t]
        run!.p.push(pt)
        if (w) run!.w!.push(w[a] + (w[b] - w[a]) * t)
    }
    const open = (a: number, t: number, o: number) => { runs.push(run = { p: [], w: w ? [] : null, o }); put(a, t) }
    if (dist(p[0], q) > r) open(0, 0, gone)
    for (let n = 1; n < p.length; n++) {
        const a = p[n - 1], b = p[n], l = dist(a, b), dx = b[0] - a[0], dy = b[1] - a[1], fx = a[0] - q[0], fy = a[1] - q[1]
        const A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), D = B * B - 4 * A * (fx * fx + fy * fy - r * r)
        // 這一小段穿過圓圈：進去的地方斷開，出來的地方重新開始
        if (A && D > 0) {
            const t0 = (-B - Math.sqrt(D)) / (2 * A), t1 = (-B + Math.sqrt(D)) / (2 * A)
            if (t0 >= 0 && t0 <= 1 && run) { put(n - 1, t0); run = null }
            if (t1 >= 0 && t1 < 1) open(n - 1, t1, gone + l * t1)
        }
        if (run) put(n, 0)
        gone += l
    }
    const s: InkStyle = { color: i.color, size: i.size, hl: i.hl, b: i.b, pat: i.pat }
    return runs.filter(l => l.p.length > 1 && l.p.reduce((n, a, k) => n + (k ? dist(l.p[k - 1], a) : 0), 0) > 1.5).map(l => {
        const k = simplify(l, .2, i.size), o = toItem(c => polyPath(shift(k.p, c)), k.p, k.w, s, l.o), at = outside(i, [o.x, o.y])
        return { ...o, id: newId(), x: at[0], y: at[1], s: i.s, r: i.r }
    })
}

// ---- 停住就變直 ----
export type ShapeKind = 'line' | 'circle' | 'ellipse' | 'triangle' | 'square' | 'rect' | 'quad'
export const SHAPE_NAMES: Record<ShapeKind, string> = { line: '直線', circle: '圓', ellipse: '橢圓', triangle: '三角形', square: '正方形', rect: '長方形', quad: '四邊形' }
export interface Neat { kind: ShapeKind; p: Pt[] }

/** 角度很接近水平、垂直、45 度就吸過去 */
export function neatLine(a: Pt, b: Pt, tol = 5): Pt[] {
    const l = dist(a, b), deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, to = Math.round(deg / 45) * 45
    if (Math.abs(deg - to) > tol) return [a, b]
    return [a, [a[0] + Math.cos(to * Math.PI / 180) * l, a[1] + Math.sin(to * Math.PI / 180) * l]]
}

/** 看得出是什麼形狀就回傳整齊的；看不出來回傳 null，照原本的筆跡 */
export function neaten(p: Pt[]): Neat | null {
    if (p.length < 2) return null
    const X = p.map(q => q[0]), Y = p.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h)
    if (diag < 24) return null
    const a = p[0], b = p[p.length - 1], gap = dist(a, b)
    if (gap > diag * .3) {
        const off = Math.max(...p.map(q => Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / gap))
        // 隨手畫的線彎一點沒關係，但來回彎的（像波浪、字）不算
        const long = p.reduce((n, q, i) => n + (i ? dist(p[i - 1], q) : 0), 0)
        return off < Math.max(5, gap * .12) || (off < gap * .2 && long < gap * 1.14) ? { kind: 'line', p: neatLine(a, b) } : null
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = w / 2, ry = h / 2
    if (Math.min(w, h) < 12) return null
    // 每一段長度差很多，要照長度平均，不能照點
    let sum = 0, len = 0
    for (let i = 1; i < p.length; i++) { const l = dist(p[i - 1], p[i]); sum += Math.abs(Math.hypot((p[i][0] - cx) / rx, (p[i][1] - cy) / ry) - 1) * l; len += l }
    if (len > diag * 5) return null // 繞了好幾圈，是在塗色
    if (sum / len < .085) {
        const round = Math.abs(w - h) < Math.max(w, h) * .18, r = (rx + ry) / 2, A = round ? r : rx, B = round ? r : ry
        return { kind: round ? 'circle' : 'ellipse', p: Array.from({ length: 73 }, (_, i) => [cx + A * Math.cos(i * Math.PI / 36), cy + B * Math.sin(i * Math.PI / 36)]) }
    }
    // 從離中心最遠的一點（一定是角）開始找轉角
    const far = p.reduce((m, q, i) => (dist(q, [cx, cy]) > dist(p[m], [cx, cy]) ? i : m), 0), ring = [...p.slice(far), ...p.slice(0, far), p[far]] as Pt[]
    let c = corners(ring, diag * .1)
    c = c.filter((q, i) => dist(q, c[(i + 1) % c.length]) > diag * .12)
    if (c.length === 3) return { kind: 'triangle', p: [...c, c[0]] }
    if (c.length !== 4) return null
    const flat = c.every((q, i) => { const n = c[(i + 1) % 4], d = Math.abs(Math.atan2(n[1] - q[1], n[0] - q[0]) * 180 / Math.PI) % 90; return Math.min(d, 90 - d) < 13 })
    if (!flat) return { kind: 'quad', p: [...c, c[0]] }
    const sq = Math.abs(w - h) < Math.max(w, h) * .15, A = sq ? (rx + ry) / 2 : rx, B = sq ? A : ry
    return { kind: sq ? 'square' : 'rect', p: [[cx - A, cy - B], [cx + A, cy - B], [cx + A, cy + B], [cx - A, cy + B], [cx - A, cy - B]] }
}
/**
 * 變成圖形之後還沒放開：中心不動，筆往外拉就變大、往裡推就變小。
 * from 是剛變成圖形時筆的位置。長方形和橢圓的寬、高分開調，其他的照比例
 */
export function pullShape(n: Neat, from: Pt, to: Pt): Neat {
    const X = n.p.map(q => q[0]), Y = n.p.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), w = x1 - x0, h = y1 - y0, c: Pt = [(x0 + x1) / 2, (y0 + y1) / 2]
    const out = (axis: 0 | 1) => Math.abs(to[axis] - c[axis]) - Math.abs(from[axis] - c[axis]), grow = (size: number, by: number) => Math.max(12, size + by * 2) / size
    let kx = grow(w, out(0)), ky = grow(h, out(1))
    if (n.kind !== 'rect' && n.kind !== 'ellipse') kx = ky = grow(Math.max(w, h), dist(to, c) - dist(from, c))
    return { kind: n.kind, p: n.p.map(q => [c[0] + (q[0] - c[0]) * kx, c[1] + (q[1] - c[1]) * ky]) }
}
function corners(ring: Pt[], tol: number): Pt[] {
    // 頭尾是同一點，先找最遠的一點切成兩半
    const mid = ring.reduce((m, q, i) => (dist(q, ring[0]) > dist(ring[m], ring[0]) ? i : m), 0)
    const half = (l: Pt[]) => simplify({ p: l, w: null }, tol).p.slice(0, -1)
    return [...half(ring.slice(0, mid + 1)), ...half(ring.slice(mid))]
}

// ---- 套索 ----
export function inLoop(q: Pt, loop: Pt[]): boolean {
    let on = false
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
        const [ax, ay] = loop[i], [bx, by] = loop[j]
        if (ay > q[1] !== by > q[1] && q[0] < (bx - ax) * (q[1] - ay) / (by - ay) + ax) on = !on
    }
    return on
}
/** 圈到了沒：筆跡要大半在圈裡，其他東西看中心 */
export function looped(i: JournalItem, loop: Pt[]): boolean {
    if (i.lk) return false
    if (i.t !== 'ink') return inLoop([i.x, i.y], loop)
    const p = inkPoints(i)
    return p.filter(q => inLoop(q, loop)).length >= p.length * .6
}
