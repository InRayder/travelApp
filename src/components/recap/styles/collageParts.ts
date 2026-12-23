/**
 * 桌上拼貼的零件：切割墊、照片、撕邊紙、便利貼、紙膠帶、迴紋針、郵票、郵戳、鉛筆。
 * k 是「落到桌上」的進度（0 還在空中、1 貼好了），影片用；圖卡都給 1。
 */
import { at, box, clamp, fiber, grain, HAND, inout, lerp, measure, newCanvas, NUM, out, photo, rnd, seg, shadow, text, W, type Ctx, type Pt, type TextStyle } from './kit'

export const INK = '#26313A'
export const PEN = '#C9302C'
export const BLUE = '#2A4F9E'

export type Img = CanvasImageSource & { width: number; height: number }
type Box = [number, number, number, number]
type TapeKind = 'stripe' | 'dot' | 'grid' | 'leaf'
/** sb/sy：影子的模糊與距離；fa：紙纖維的濃淡 */
interface PaperOpts { sb?: number; sy?: number; fa?: number }

const mats = new Map<number, HTMLCanvasElement>()
/** 切割墊：格線、斜線、刻度和刀痕；畫一次就留著 */
export function mat(c: Ctx, x0: number, h: number) {
    let m = mats.get(h)
    if (!m) {
        const [el, q] = newCanvas(W, h)
        q.fillStyle = '#24645B'
        q.fillRect(0, 0, W, h)
        const line = (x1: number, y1: number, x2: number, y2: number, a: number, w: number) => {
            q.strokeStyle = `rgba(205,236,220,${a})`
            q.lineWidth = w
            q.beginPath()
            q.moveTo(x1, y1)
            q.lineTo(x2, y2)
            q.stroke()
        }
        for (let i = 0; i <= W / 54; i++) line(i * 54, 0, i * 54, h, i % 5 ? 0.1 : 0.26, i % 5 ? 1.2 : 2)
        for (let j = 0; j <= h / 54; j++) line(0, j * 54, W, j * 54, j % 5 ? 0.1 : 0.26, j % 5 ? 1.2 : 2)
        line(0, h, W, h - W, 0.13, 1.6)
        line(0, h, W, h - W * Math.tan(Math.PI / 6), 0.13, 1.6)
        for (let i = 0; i <= W / 10.8; i++) line(i * 10.8, h, i * 10.8, h - (i % 5 ? 9 : 18), 0.35, 1.4)
        for (let i = 0; i < 26; i++) {
            const x = rnd(i + 9) * W, y = rnd(i + 33) * h, a = rnd(i + 5) * 3, l = 60 + rnd(i) * 240
            line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 0.05 + rnd(i) * 0.07, 1)
        }
        grain(q, 0, 0, W, h, 1)
        mats.set(h, (m = el))
    }
    c.drawImage(m, x0, 0)
}

/** 整張桌面的光：左上亮、四角暗 */
export function light(c: Ctx, H: number) {
    let g = c.createRadialGradient(W * 0.25, H * 0.12, 50, W * 0.45, H * 0.45, H * 0.85)
    g.addColorStop(0, 'rgba(255,246,214,.2)')
    g.addColorStop(0.45, 'rgba(255,246,214,0)')
    g.addColorStop(1, 'rgba(3,22,22,.42)')
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
}

/** 東西從 t0 開始落到桌上 */
export function drop(c: Ctx, p: number, t0: number, x: number, y: number, rot: number, fn: (k: number) => void) {
    const k = seg(p, t0, 0.38)
    if (k <= 0) return
    const e = out(k)
    at(c, x, y, rot + (1 - e) * 0.09, lerp(1.22, 1, e), () => {
        c.globalAlpha = clamp(k * 3)
        fn(k)
    })
}

/** 紙面的明暗 */
export function face(c: Ctx, x: number, y: number, w: number, h: number) {
    const g = c.createLinearGradient(x, y, x + w * 0.6, y + h)
    g.addColorStop(0, 'rgba(255,255,255,.35)')
    g.addColorStop(0.5, 'rgba(255,255,255,0)')
    g.addColorStop(1, 'rgba(40,40,30,.07)')
    c.fillStyle = g
    c.fillRect(x - 20, y - 20, w + 40, h + 40)
}

/** 任意形狀的紙：影子＋纖維 */
export function shape(c: Ctx, path: () => void, box: Box, col: string, k: number, o: PaperOpts = {}) {
    const lift = 1 - k
    c.save()
    shadow(c, 'rgba(2,22,20,.34)', (o.sb || 34) + lift * 50, 10 + lift * 30, (o.sy || 20) + lift * 60)
    c.fillStyle = col
    path()
    c.fill()
    shadow(c, 'rgba(2,22,20,.4)', 5, 1, 3)
    path()
    c.fill()
    c.restore()
    c.save()
    path()
    c.clip()
    face(c, ...box)
    fiber(c, box[0] - 20, box[1] - 20, box[2] + 40, box[3] + 40, o.fa || 0.8)
    grain(c, box[0] - 20, box[1] - 20, box[2] + 40, box[3] + 40, 0.7)
    c.restore()
}

export const rect = (c: Ctx, x: number, y: number, w: number, h: number) => () => {
    c.beginPath()
    c.rect(x, y, w, h)
}

/** 下緣兩個角微微翹起 */
export function curl(c: Ctx, x: number, y: number, w: number, h: number) {
    c.save()
    shadow(c, 'rgba(2,22,20,.55)', 24, 6, 16)
    c.fillStyle = 'rgba(2,22,20,.5)'
    for (const s of [-1, 1]) {
        const cx = s < 0 ? x : x + w
        c.beginPath()
        c.moveTo(cx - s * 18, y + h - 60)
        c.lineTo(cx - s * 10, y + h - 4)
        c.lineTo(cx - s * w * 0.35, y + h - 14)
        c.fill()
    }
    c.restore()
}

/** 洗出來的照片；有 cap 就留白邊寫字 */
export function print(c: Ctx, im: Img, w: number, h: number, k: number, cap = '') {
    const b = 26,
        bh = cap ? 104 : b,
        x = -w / 2 - b,
        y = -h / 2 - b,
        W2 = w + b * 2,
        H2 = h + b + bh
    curl(c, x, y, W2, H2)
    shape(c, rect(c, x, y, W2, H2), [x, y, W2, H2], '#FCFCFA', k, { fa: 0.35 })
    photo(c, im, -w / 2, -h / 2, w, h)
    c.save()
    c.beginPath()
    c.rect(-w / 2, -h / 2, w, h)
    c.clip()
    c.fillStyle = 'rgba(255,214,150,.07)'
    c.fillRect(-w / 2, -h / 2, w, h)
    const g = c.createLinearGradient(-w / 2, -h / 2, w * 0.3, h / 2)
    g.addColorStop(0, 'rgba(255,255,255,.26)')
    g.addColorStop(0.36, 'rgba(255,255,255,.05)')
    g.addColorStop(0.365, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(-w / 2, -h / 2, w, h)
    c.strokeStyle = 'rgba(20,20,20,.28)'
    c.lineWidth = 3
    c.strokeRect(-w / 2, -h / 2, w, h)
    c.restore()
    if (cap) text(c, cap, -w / 2 + 8, h / 2 + 70, { s: 48, f: HAND, c: INK })
}

/** 撕邊紙：外圈露出白色纖維 */
export function torn(c: Ctx, x: number, y: number, w: number, h: number, col: string, seed: number, k: number, edge: string = 'tb') {
    const mk = (ins: number, sd: number, amp: number) => () => {
        c.beginPath()
        const n = Math.round(w / 9)
        const jag = (i: number, q: number) => (rnd(sd + i * 1.7 + q) * 0.6 + rnd(sd + Math.floor(i / 4) * 3.1 + q) * 0.9) * amp
        for (let i = 0; i <= n; i++) c.lineTo(x + ins * 0.4 + ((w - ins * 0.8) * i) / n, y + ins + (edge.includes('t') ? jag(i, 0) : 0))
        for (let i = n; i >= 0; i--) c.lineTo(x + ins * 0.4 + ((w - ins * 0.8) * i) / n, y + h - ins - (edge.includes('b') ? jag(i, 60) : 0))
        c.closePath()
    }
    shape(c, mk(0, seed, 10), [x, y, w, h], '#FFFFFF', k, { sb: 22, sy: 12 })
    if (col != '#fff') {
        c.save()
        mk(8, seed + 3, 11)()
        c.fillStyle = col
        c.fill()
        c.clip()
        face(c, x, y, w, h)
        fiber(c, x, y, w, h, 0.7)
        grain(c, x, y, w, h, 0.8)
        c.restore()
    }
}

/** 便利貼：上緣黏著、下緣翹起 */
export function sticky(c: Ctx, w: number, h: number, col: string, k: number) {
    const x = -w / 2,
        y = -h / 2,
        p = () => {
            c.beginPath()
            c.moveTo(x, y)
            c.lineTo(x + w, y)
            c.lineTo(x + w + 3, y + h - 10)
            c.quadraticCurveTo(x + w * 0.6, y + h + 8, x + 2, y + h - 4)
            c.closePath()
        }
    curl(c, x, y, w, h)
    shape(c, p, [x, y, w, h], col, k, { fa: 0.35, sb: 26, sy: 18 })
    c.save()
    p()
    c.clip()
    let g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, 'rgba(0,0,0,.07)')
    g.addColorStop(0.16, 'rgba(0,0,0,0)')
    g.addColorStop(0.72, 'rgba(255,255,255,0)')
    g.addColorStop(0.92, 'rgba(255,255,255,.35)')
    g.addColorStop(1, 'rgba(0,0,0,.05)')
    c.fillStyle = g
    c.fillRect(x, y, w + 6, h + 10)
    c.restore()
}

/** 紙膠帶 */
export function tape(c: Ctx, x: number, y: number, rot: number, w: number, base: string, kind: TapeKind, alt = '#fff') {
    at(c, x, y, rot, 1, () => {
        const h = 58,
            n = 9,
            path = () => {
                c.beginPath()
                c.moveTo(-w / 2, -h / 2)
                c.lineTo(w / 2, -h / 2)
                for (let i = 0; i < n; i++) {
                    c.lineTo(w / 2 + 6, -h / 2 + ((i + 0.5) * h) / n)
                    c.lineTo(w / 2, -h / 2 + ((i + 1) * h) / n)
                }
                c.lineTo(-w / 2, h / 2)
                for (let i = n; i > 0; i--) {
                    c.lineTo(-w / 2 - 6, -h / 2 + ((i - 0.5) * h) / n)
                    c.lineTo(-w / 2, -h / 2 + ((i - 1) * h) / n)
                }
                c.closePath()
            }
        c.save()
        shadow(c, 'rgba(2,22,20,.28)', 7, 2, 4)
        c.globalAlpha *= 0.86
        c.fillStyle = base
        path()
        c.fill()
        c.restore()
        c.save()
        path()
        c.clip()
        c.fillStyle = c.strokeStyle = alt
        c.globalAlpha *= 0.75
        if (kind == 'stripe')
            for (let q = -w; q < w; q += 26) {
                c.lineWidth = 8
                c.beginPath()
                c.moveTo(q, -h)
                c.lineTo(q - 46, h)
                c.stroke()
            }
        if (kind == 'dot')
            for (let q = -w / 2, i = 0; q < w / 2 + 20; q += 22, i++)
                for (const j of [-1, 0, 1]) {
                    c.beginPath()
                    c.arc(q + (j ? 0 : 11), j * 20, 4.6, 0, 7)
                    c.fill()
                }
        if (kind == 'grid') {
            c.lineWidth = 2.5
            for (let q = -w / 2; q < w / 2; q += 18) {
                c.beginPath()
                c.moveTo(q, -h)
                c.lineTo(q, h)
                c.stroke()
            }
            for (let j = -h / 2 + 5; j < h / 2; j += 16) {
                c.beginPath()
                c.moveTo(-w, j)
                c.lineTo(w, j)
                c.stroke()
            }
        }
        if (kind == 'leaf')
            for (let q = -w / 2 + 20, i = 0; q < w / 2; q += 34, i++) {
                c.save()
                c.translate(q, i % 2 ? 10 : -10)
                for (let k = 0; k < 5; k++) {
                    const a = k * 1.2566
                    c.beginPath()
                    c.arc(Math.cos(a) * 6, Math.sin(a) * 6, 4.6, 0, 7)
                    c.fill()
                }
                c.fillStyle = '#E9A84A'
                c.beginPath()
                c.arc(0, 0, 3.4, 0, 7)
                c.fill()
                c.restore()
            }
        c.globalAlpha = 1
        for (let i = 0; i < 5; i++) {
            const q = (rnd(i + w) - 0.5) * w,
                g = c.createLinearGradient(q - 7, 0, q + 7, 0)
            g.addColorStop(0, 'rgba(0,0,0,.09)')
            g.addColorStop(0.5, 'rgba(255,255,255,.4)')
            g.addColorStop(1, 'rgba(255,255,255,0)')
            c.fillStyle = g
            c.fillRect(q - 7, -h / 2, 14, h)
        }
        const g = c.createLinearGradient(0, -h / 2, 0, h / 2)
        g.addColorStop(0, 'rgba(255,255,255,.35)')
        g.addColorStop(0.3, 'rgba(255,255,255,0)')
        g.addColorStop(1, 'rgba(0,0,0,.08)')
        c.fillStyle = g
        c.fillRect(-w / 2, -h / 2, w, h)
        c.restore()
    })
}

/** 迴紋針 */
export function clip(c: Ctx, x: number, y: number, rot: number, col: string[] = ['#6D7A80', '#C9D3D7', '#F6FAFB']) {
    at(c, x, y, rot, 1, () => {
        const p = () => {
            c.beginPath()
            c.moveTo(-16, 34)
            c.lineTo(-16, -62)
            c.arc(4, -62, 20, Math.PI, 0)
            c.lineTo(24, 58)
            c.arc(-3, 58, 27, 0, Math.PI)
            c.lineTo(-30, -44)
            c.stroke()
        }
        c.lineCap = 'round'
        c.save()
        shadow(c, 'rgba(2,22,20,.45)', 6, 4, 6)
        c.strokeStyle = col[0]
        c.lineWidth = 8
        p()
        c.restore()
        c.strokeStyle = col[1]
        c.lineWidth = 5.5
        p()
        c.translate(-1.3, -1.3)
        c.strokeStyle = col[2]
        c.lineWidth = 1.8
        p()
    })
}

/** 郵票 */
export function stamp(c: Ctx, im: Img, w: number, h: number, k: number, val: string) {
    const r = 8,
        n = Math.round(w / 24),
        m = Math.round(h / 24),
        p = () => {
            c.beginPath()
            const x = -w / 2,
                y = -h / 2
            c.moveTo(x, y)
            for (let i = 0; i < n; i++) c.arc(x + ((i + 0.5) * w) / n, y, r, Math.PI, 0, true)
            c.lineTo(-x, y)
            for (let i = 0; i < m; i++) c.arc(-x, y + ((i + 0.5) * h) / m, r, -Math.PI / 2, Math.PI / 2, true)
            c.lineTo(-x, -y)
            for (let i = n; i > 0; i--) c.arc(x + ((i - 0.5) * w) / n, -y, r, 0, Math.PI, true)
            c.lineTo(x, -y)
            for (let i = m; i > 0; i--) c.arc(x, y + ((i - 0.5) * h) / m, r, Math.PI / 2, -Math.PI / 2, true)
            c.closePath()
        }
    shape(c, p, [-w / 2, -h / 2, w, h], '#FDFDFB', k, { sb: 12, sy: 7, fa: 0.4 })
    photo(c, im, -w / 2 + 20, -h / 2 + 20, w - 40, h - 40)
    c.fillStyle = 'rgba(255,240,215,.1)'
    c.fillRect(-w / 2 + 20, -h / 2 + 20, w - 40, h - 40)
    text(c, val, w / 2 - 32, -h / 2 + 66, { s: 44, w: 800, f: NUM, c: '#fff', al: 'right' })
}

/** 郵戳 */
export function postmark(c: Ctx, x: number, y: number, rot: number, k: number, t: string, d: string) {
    if (k <= 0) return
    at(c, x, y, rot, lerp(1.25, 1, out(k)), () => {
        c.save()
        c.globalCompositeOperation = 'multiply'
        c.globalAlpha = 0.78 * clamp(k * 2)
        c.strokeStyle = '#33424E'
        c.lineWidth = 4
        for (const r of [74, 54]) {
            c.beginPath()
            c.arc(0, 0, r, 0, 7)
            c.stroke()
        }
        text(c, d, 0, 16, { s: 44, w: 800, f: NUM, c: '#33424E', al: 'center' })
        ;[...t].forEach((ch, i) => {
            const a = (i - (t.length - 1) / 2) * 0.36
            at(c, Math.sin(a) * 64, -Math.cos(a) * 64 + 0, a, 1, () => text(c, ch, 0, 7, { s: 18, w: 700, c: '#33424E', al: 'center' }))
        })
        c.lineWidth = 4
        for (let j = -2; j <= 2; j++) {
            c.beginPath()
            for (let q = 0; q <= 170; q += 6) c.lineTo(80 + q, j * 19 + Math.sin(q / 15) * 6)
            c.stroke()
        }
        c.restore()
    })
}

/** 筆畫：照進度畫到哪裡 */
export function penLine(c: Ctx, k: number, pts: Pt[], col: string, w: number) {
    if (k <= 0) return
    const n = Math.floor((pts.length - 1) * k)
    c.save()
    c.strokeStyle = col
    c.lineCap = 'round'
    c.globalAlpha *= 0.92
    for (let i = 0; i < n; i++) {
        c.lineWidth = w * (0.72 + 0.5 * Math.sin((i / pts.length) * Math.PI) + 0.14 * rnd(i))
        c.beginPath()
        c.moveTo(...pts[i])
        c.lineTo(...pts[i + 1])
        c.stroke()
    }
    c.restore()
}

/** 手畫的底線 */
export const squig = (x: number, y: number, w: number): Pt[] => Array.from({ length: 60 }, (_, i) => [x + (w * i) / 59, y + Math.sin(i * 0.55) * 4 + Math.sin(i * 0.13) * 4])

/** 手畫的圈 */
export const ring = (x: number, y: number, a: number, b: number): Pt[] =>
    Array.from({ length: 90 }, (_, i) => {
        const t = -2.2 + (i / 89) * 7.1
        return [x + Math.cos(t) * a * (1 + i * 0.0009), y + Math.sin(t) * b * (1 - i * 0.0008) - i * 0.05]
    })

/** 一個字一個字寫出來 */
export function write(c: Ctx, s: string, x: number, y: number, k: number, o: TextStyle) {
    if (k <= 0) return
    const m = measure(c, s, o),
        x0 = o.al == 'center' ? x - m / 2 : o.al == 'right' ? x - m : x
    c.save()
    c.beginPath()
    c.rect(x0 - 20, y - o.s * 1.2, (m + 40) * inout(k), o.s * 1.6)
    c.clip()
    text(c, s, x, y, o)
    c.restore()
}

export function pencil(c: Ctx, x: number, y: number, rot: number) {
    at(c, x, y, rot, 1, () => {
        const w = 30,
            L = 620
        c.save()
        shadow(c, 'rgba(2,22,20,.4)', 16, 10, 16)
        const g = c.createLinearGradient(0, -w / 2, 0, w / 2)
        g.addColorStop(0, '#F7CF5A')
        g.addColorStop(0.32, '#F0B429')
        g.addColorStop(0.34, '#E0A01C')
        g.addColorStop(0.7, '#C98B12')
        g.addColorStop(1, '#A87008')
        c.fillStyle = g
        c.fillRect(0, -w / 2, L, w)
        c.restore()
        c.fillStyle = '#E9C79A'
        c.beginPath()
        c.moveTo(0, -w / 2)
        c.lineTo(-52, 0)
        c.lineTo(0, w / 2)
        c.quadraticCurveTo(8, 8, 0, 5)
        c.quadraticCurveTo(9, 0, 0, -5)
        c.quadraticCurveTo(8, -9, 0, -w / 2)
        c.fill()
        c.fillStyle = '#33383B'
        c.beginPath()
        c.moveTo(-34, -5.2)
        c.lineTo(-54, 0)
        c.lineTo(-34, 5.2)
        c.fill()
        const m = c.createLinearGradient(0, -w / 2, 0, w / 2)
        m.addColorStop(0, '#E8EDEE')
        m.addColorStop(0.4, '#AEB8BC')
        m.addColorStop(1, '#707C81')
        c.fillStyle = m
        c.fillRect(L, -w / 2, 46, w)
        c.fillStyle = 'rgba(40,50,55,.35)'
        for (const q of [8, 18, 28]) c.fillRect(L + q, -w / 2, 4, w)
        c.fillStyle = '#E58A8F'
        box(c, L + 46, -w / 2, 38, w, [0, 12, 12, 0])
        c.fill()
    })
}
