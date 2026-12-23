/**
 * 「桌上拼貼」「一條鐵路」共用的繪圖工具：寫字、照片、紙張質感、緩動。
 * 座標一律以 1080 寬為準，外面再用 ctx.scale 縮放。
 */
import type { CardSpec, CardTheme } from '../../../utils/recapCards'
import { wrapText } from '../../../utils/recapCards'
import type { TripMood } from '../../../utils/recapScene'
import type { CardData } from '../recapCardDraw'

export type Ctx = CanvasRenderingContext2D
export type Pt = [number, number]

/** 要畫的一疊卡片；t 用在影片，圖卡直接畫最後的樣子 */
export interface Stage {
    cards: CardSpec[]
    h: number
    d: CardData
    theme: CardTheme
    mood: TripMood
    /** 影片每張停幾秒 */
    sec: number
}

export const W = 1080
export const TAU = Math.PI * 2
/** 進度給這個值就是「動畫都跑完了」 */
export const DONE = 9

export const SANS = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC","Noto Sans CJK TC",sans-serif'
export const NUM = `"Barlow Condensed",${SANS}`
export const HAND = `"LXGW WenKai TC",${SANS}`
export const MARKER = `"LXGW Marker Gothic",${SANS}`

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 從 start 開始、花 dur 的那一段走到哪裡（0～1） */
export const seg = (p: number, start: number, dur: number) => clamp((p - start) / dur)
export const out = (t: number) => 1 - (1 - t) ** 3
export const back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
export const inout = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
export const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}
/** 固定的亂數：同一個 seed 每一格都一樣，畫面才不會抖 */
export const rnd = (s: number) => {
    const x = Math.sin(s * 127.1) * 43758.5
    return x - Math.floor(x)
}

export interface TextStyle {
    /** 字級 */
    s: number
    /** 顏色 */
    c?: string
    w?: number
    f?: string
    al?: CanvasTextAlign
    /** 字距 */
    ls?: number
    /** 透明度 */
    a?: number
}

function setFont(c: Ctx, o: TextStyle) {
    c.font = `${o.w || 700} ${o.s}px ${o.f || SANS}`
    ;(c as Ctx & { letterSpacing?: string }).letterSpacing = `${o.ls || 0}px`
}

export function text(c: Ctx, s: string | number, x: number, y: number, o: TextStyle) {
    c.save()
    if (o.a != null) c.globalAlpha *= o.a
    setFont(c, o)
    c.fillStyle = o.c || '#000'
    c.textAlign = o.al || 'left'
    c.textBaseline = 'alphabetic'
    c.fillText(String(s), x, y)
    c.restore()
}

export function measure(c: Ctx, s: string, o: TextStyle): number {
    c.save()
    setFont(c, o)
    const m = c.measureText(s).width
    c.restore()
    return m
}

/** 塞進 max 寬的最大字級（不超過 o.s） */
export const fitSize = (c: Ctx, s: string, max: number, o: TextStyle) => Math.min(o.s, (max / Math.max(1, measure(c, s, { ...o, s: 100 }))) * 100)

export const wrap = (c: Ctx, s: string, max: number, o: TextStyle, lines?: number) => wrapText(s, max, v => measure(c, v, o), lines)

/** 從大到小試字級，挑第一個放得進 lines 行的；都放不下就用最小的加刪節號 */
export function fitLines(c: Ctx, s: string, max: number, sizes: number[], lines: number, o: Omit<TextStyle, 's'>): { lines: string[]; s: number } {
    for (const size of sizes) {
        const l = wrap(c, s, max, { ...o, s: size })
        if (l.length <= lines) return { lines: l, s: size }
    }
    const last = sizes[sizes.length - 1]
    return { lines: wrap(c, s, max, { ...o, s: last }, lines), s: last }
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
}

export function at(c: Ctx, x: number, y: number, rot: number, s: number, fn: () => void) {
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(s, s)
    fn()
    c.restore()
}

/** 照片填滿一個框（多的裁掉） */
export function photo(c: Ctx, im: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
    const s = Math.max(w / im.width, h / im.height)
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    c.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s)
    c.restore()
}

/** 兩段式的平塗漸層：每一格都是實色，像印刷的色塊，不會有塑膠光澤 */
export function flat(c: Ctx, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    const add = g.addColorStop.bind(g)
    let prev: [number, string] | null = null
    g.addColorStop = (p, color) => {
        if (prev) {
            const m = (prev[0] + p) / 2
            add(m, prev[1])
            add(m, color)
        }
        add(p, color)
        prev = [p, color]
    }
    return g
}

export function newCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    return [el, el.getContext('2d')!]
}

// ── 紙張質感：雜點與纖維，各做一張小圖重複貼 ──

let noise: HTMLCanvasElement | null = null
let fibers: HTMLCanvasElement | null = null

function noiseTile() {
    if (noise) return noise
    const [el, c] = newCanvas(320, 320)
    const img = c.createImageData(320, 320)
    let s = 7
    for (let i = 0; i < img.data.length; i += 4) {
        s = (s * 16807) % 2147483647
        const v = s % 256
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 127 ? 255 : 0
        img.data[i + 3] = Math.abs(v - 127) * 0.16
    }
    c.putImageData(img, 0, 0)
    return (noise = el)
}

function fiberTile() {
    if (fibers) return fibers
    const [el, c] = newCanvas(480, 480)
    for (let i = 0; i < 420; i++) {
        const x = rnd(i) * 480, y = rnd(i + 500) * 480, a = rnd(i + 900) * TAU, l = 5 + rnd(i + 77) * 16
        c.strokeStyle = i % 2 ? `rgba(90,80,60,${0.05 + rnd(i + 3) * 0.08})` : `rgba(255,255,255,${0.25 + rnd(i + 3) * 0.3})`
        c.lineWidth = 0.9
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + 3, y + Math.sin(a) * l * 0.6 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l)
        c.stroke()
    }
    return (fibers = el)
}

function tile(c: Ctx, src: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number, mode: GlobalCompositeOperation) {
    c.save()
    c.globalAlpha = Math.min(1, c.globalAlpha * a)
    c.globalCompositeOperation = mode
    c.translate(x, y)
    c.fillStyle = c.createPattern(src, 'repeat')!
    c.fillRect(0, 0, w, h)
    c.restore()
}
export const grain = (c: Ctx, x: number, y: number, w: number, h: number, a = 1) => tile(c, noiseTile(), x, y, w, h, a, 'soft-light')
export const fiber = (c: Ctx, x: number, y: number, w: number, h: number, a = 1) => tile(c, fiberTile(), x, y, w, h, a, 'source-over')

export function shadow(c: Ctx, color: string, blur: number, x: number, y: number) {
    // canvas 的陰影不會跟著 ctx.scale 縮放，自己乘上比例，縮圖和影片的陰影才會一樣
    const m = c.getTransform()
    const k = Math.hypot(m.a, m.b) || 1
    c.shadowColor = color
    c.shadowBlur = blur * k
    c.shadowOffsetX = x * k
    c.shadowOffsetY = y * k
}
