/**
 * 一條鐵路的風景：所有圖卡接成一條很長的路，每張卡佔 1080 寬，鏡頭在 view.cam 的位置。
 * 顏色照天色走（0 早上 → 4 傍晚 → 5 晚上），圖卡之間會漸漸變色，所以左右兩張接得起來。
 */
import type { RailStop, Season, Vehicle } from '../../../utils/recapScene'
import { at, box, clamp, flat, lerp, rnd, smooth, W, type Ctx } from './kit'

/** 每個天色的顏色：早上、上午、中午、下午、傍晚、晚上 */
const TONES = {
    sky0: ['#3E7F99', '#5590A3', '#7BA5AB', '#8D99B0', '#D25F3F', '#1B2A4C'],
    sky1: ['#F1E4C6', '#EFE4C9', '#F3E2BE', '#F0D2AD', '#F4C685', '#4D4F7C'],
    far: ['#93B1B3', '#8FAEB2', '#9EB3AB', '#A4A7B2', '#B06C5C', '#2D3B63'],
    mid: ['#719C86', '#6E9A86', '#879F79', '#8C957F', '#914F48', '#263257'],
    near: ['#4C7F68', '#4A7C67', '#6B8855', '#617E6C', '#6E3D3B', '#1C274A'],
    near2: ['#376652', '#366450', '#546F3F', '#4A6656', '#57302F', '#162042'],
    gr0: ['#77A067', '#73996A', '#8D9C58', '#7C8F70', '#7C4C41', '#232F57'],
    gr1: ['#3D6A4E', '#39674F', '#5C7241', '#4B6957', '#503235', '#151F40'],
    cloud: ['#F8F0DF', '#F8F0DF', '#F8EDD3', '#F5E7D4', '#F2BF98', '#545A8C'],
    tree: ['#2B5A49', '#295647', '#4B643A', '#3B5B4E', '#4B2C30', '#121C3D'],
    sea0: ['#A5CCC6', '#A5CCC6', '#A9CDC2', '#B5C3BE', '#F6B27C', '#4A5486'],
    sea1: ['#5FA0AA', '#5B9DA9', '#5E9FA2', '#7F9FAC', '#C8756E', '#2F3B6C'],
    sea2: ['#2F6F86', '#2D6C84', '#3A7583', '#4C6F88', '#5B4A72', '#1C2650'],
} as const
export type Tone = keyof typeof TONES
const RGB = Object.fromEntries(Object.entries(TONES).map(([k, v]) => [k, v.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))])) as Record<Tone, number[][]>

/** 同一種交通工具連續走的一段 */
export interface Run { from: number; to: number; vehicle: Vehicle }
interface Trees { gap: number; skip: number; s: number; k: Tone }

/** 這一格畫面的狀態；每次畫之前先設好 */
export const view = {
    /** 鏡頭看著第幾張卡（影片時是小數） */
    u: 0,
    cam: 0,
    /** 圖卡：天色照畫面上的位置變；影片：整個畫面同一個天色 */
    still: true,
    stops: [] as RailStop[],
    runs: [] as Run[],
    plane: false,
    snow: false,
    season: 'spring' as Season,
}

/** 第 u 張卡（可以是小數）的天色 */
export function skyAt(u: number): number {
    const s = view.stops, i = clamp(Math.floor(u), 0, s.length - 1), j = Math.min(s.length - 1, i + 1)
    return lerp(s[i].sky, s[j].sky, clamp(u - i))
}
export const uAt = (x: number) => skyAt(view.still ? view.u + x / W - 0.5 : view.u)
export const night = (x: number) => clamp((uAt(x) - 4.35) / 0.5)

export function col(tone: Tone, sky: number, a = 1): string {
    const A = RGB[tone], i = clamp(Math.floor(sky), 0, 5), j = Math.min(5, i + 1), t = clamp(sky - i)
    return `rgba(${A[i].map((v, q) => Math.round(lerp(v, A[j][q], t)))},${a})`
}
/** 橫跨整個畫面的顏色 */
function fillX(c: Ctx, tone: Tone): string | CanvasGradient {
    if (!view.still) return col(tone, uAt(0))
    const g = c.createLinearGradient(0, 0, W, 0)
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, col(tone, uAt((i / 12) * W)))
    return g
}

/** 路面高度，微微起伏 */
export const track = (x: number, H: number) => H * 0.822 + Math.sin(x / 560) * 9
/** 月台地面的高度 */
export const platformTop = (H: number) => H * 0.742
/** 隧道兩個洞口離中心多遠 */
export const PORTAL = 95

/** 這裡離海多近（0 陸地、1 整片海）：海邊的那張卡，加上飛機封面的左半邊 */
export function sea(wx: number): number {
    const u = wx / W
    let v = view.plane ? 1 - smooth(0.62, 0.94, u) : 0
    for (const [a, b] of seaSpans()) v = Math.max(v, smooth(a - 0.08, a + 0.14, u) * (1 - smooth(b - 0.16, b + 0.06, u)))
    return v
}
/** 連續的海邊卡片接成一整片海 */
export function seaSpans(): Array<[number, number]> {
    const out: Array<[number, number]> = []
    view.stops.forEach((s, i) => {
        if (s.land !== 'sea') return
        const last = out[out.length - 1]
        if (last && last[1] === i) last[1] = i + 1
        else out.push([i, i + 1])
    })
    return out
}

/** 丘陵的稜線 */
export const ridge = (u: number, s: number, f: number) => 0.5 + 0.27 * Math.sin(u / f + s) + 0.17 * Math.sin((u / f) * 2.3 + s * 3) + 0.06 * Math.sin((u / f) * 5.1 + s * 5)

/** 遠山的尖峰 */
export const peak = (u: number) => {
    const k = u / 690,
        i = Math.floor(k),
        f = k - i,
        h = 0.62 + 0.38 * rnd(i + 11)
    const tw = Math.max(1 - Math.abs(f - 0.4) / 0.36, 0.86 * (1 - Math.abs(f - 0.63) / 0.3))
    return Math.max(0, tw) * h + 0.03 * Math.sin(u / 19) + 0.02 * Math.sin(u / 7.3)
}

/** 最遠的山 */
export function farMt(c: Ctx, H: number, par: number) {
    const base = H * 0.7,
        amp = H * 0.24,
        u0 = view.cam * par
    // 飛機封面的左半邊是海，山從岸上才長出來
    const land = (x: number, a: number, b: number) => (view.plane ? smooth(a, b, (x + view.cam) / W) : 1)
    const Y = (x: number) => base - amp * (0.1 + 0.9 * Math.max(0, peak(x + u0))) * land(x, 0.7, 1.12) + H * 0.05 * (1 - land(x, 0.6, 0.95))
    c.fillStyle = fillX(c, 'far')
    c.beginPath()
    c.moveTo(0, H)
    for (let x = 0; x <= W; x += 5) c.lineTo(x, Y(x))
    c.lineTo(W, H)
    c.fill()
    c.save()
    c.beginPath()
    c.moveTo(0, H)
    for (let x = 0; x <= W; x += 5) c.lineTo(x, Y(x))
    c.lineTo(W, H)
    c.clip()
    const SL = (x: number) => base - amp * 0.56 + Math.sin((x + u0) / 11) * 9 + Math.sin((x + u0) / 4.7) * 5 + Math.sin((x + u0) / 29) * 12
    for (let i = Math.floor(u0 / 690) - 1; i < (u0 + W) / 690 + 1; i++) {
        const px = (i + 0.4) * 690 - u0,
            py = Y(px)
        c.fillStyle = 'rgba(40,60,120,.11)'
        c.beginPath()
        c.moveTo(px, py - 6)
        c.lineTo(px + 34, py + H * 0.05)
        c.lineTo(px + 8, py + H * 0.08)
        c.lineTo(px + 58, py + H * 0.14)
        c.lineTo(px + 30, py + H * 0.3)
        c.lineTo(px + 330, py + H * 0.3)
        c.closePath()
        c.fill()
    }
    if (view.snow) {
        // 雪線以上，晚上帶一點藍
        const tint = (q: number) => `rgba(${255 - 80 * q},${255 - 72 * q},255,${0.9 - 0.4 * q})`
        if (view.still) {
            const g = c.createLinearGradient(0, 0, W, 0)
            for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, tint(night((i / 8) * W)))
            c.fillStyle = g
        } else c.fillStyle = tint(night(W / 2))
        c.beginPath()
        c.moveTo(-5, Y(-5) - 3)
        for (let x = -5; x <= W + 5; x += 3) c.lineTo(x, Y(x) - 3)
        for (let x = W + 5; x >= -5; x -= 3) c.lineTo(x, Math.max(Y(x) - 3, SL(x)))
        c.fill()
    }
    c.restore()
}

/** 一層丘陵，回傳地面高度的函式 */
export function hill(c: Ctx, H: number, par: number, k: Tone, base: number, amp: number, s: number, f: number, trees?: Trees) {
    const u0 = view.cam * par,
        Y = (x: number) => base - amp * ridge(x + u0, s, f) * (1 - sea(x + view.cam) * 1.35)
    const path = () => {
        c.beginPath()
        c.moveTo(0, H)
        for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, Y(x))
        c.lineTo(W + 8, H)
    }
    if (trees)
        for (let i = Math.floor((u0 - 40) / trees.gap); i * trees.gap < u0 + W + 40; i++) {
            const q = rnd(i * 3 + s)
            if (q < trees.skip) continue
            const x = i * trees.gap + rnd(i + s) * trees.gap * 0.8 - u0
            if (sea(x + view.cam) > 0.25) continue
            conifer(c, x, Y(x) + 4, trees.s * (0.65 + 0.7 * rnd(i + s * 2)), trees.k, x)
        }
    c.fillStyle = fillX(c, k)
    path()
    c.fill()
    c.save()
    path()
    c.clip()
    const g = flat(c, 0, base - amp, 0, base)
    g.addColorStop(0, 'rgba(255,244,200,.12)')
    g.addColorStop(0.6, 'rgba(255,255,255,0)')
    g.addColorStop(1, 'rgba(10,40,50,.1)')
    c.fillStyle = g
    c.fillRect(0, base - amp, W, H)
    for (let i = Math.floor((u0 - 40) / 34); i * 34 < u0 + W + 40; i++)
        for (let j = 0; j < 4; j++) {
            const q = rnd(i * 7 + j * 13 + s)
            if (q < 0.45) continue
            const x = i * 34 + q * 30 - u0,
                y = Y(x) + 18 + j * 26 * (0.6 + q)
            c.fillStyle = col('tree', uAt(x), 0.13)
            conifer(c, x, y + 20, trees ? trees.s * 0.72 : 18, null, x)
        }
    c.restore()
    return Y
}

/** 針葉樹 */
export function conifer(c: Ctx, x: number, y: number, s: number, k: Tone | null, sx: number) {
    if (k) c.fillStyle = col(k, uAt(sx))
    c.beginPath()
    for (const [a, b, w] of [
        [1.9, 1.05, 0.42],
        [1.45, 0.5, 0.58],
        [0.95, 0, 0.72],
    ]) {
        c.moveTo(x, y - s * a)
        c.lineTo(x + s * w * 0.62, y - s * b)
        c.lineTo(x - s * w * 0.62, y - s * b)
    }
    c.fill()
}

/** 圓樹；plum 開花、maple 楓紅 */
export function round(c: Ctx, x: number, y: number, s: number, kind: 'plum' | 'maple' | 'green') {
    const v = uAt(x),
        n = night(x)
    c.fillStyle = n > 0.5 ? '#1A1F40' : '#6B4A3A'
    c.fillRect(x - s * 0.06, y - s * 0.7, s * 0.12, s * 0.7)
    const P = kind === 'plum' ? (n > 0.5 ? ['#4B3F70', '#6C5A92', '#8C79B0'] : ['#D98BA3', '#F1B6C5', '#FFDCE3'])
        : kind === 'maple' ? (n > 0.5 ? ['#4A2F52', '#6A4460', '#87596B'] : ['#A8452C', '#CF6A34', '#E9A04C'])
        : [col('tree', v), col('near2', v), col('near', v)]
    const LEAVES = [
        [[0, -1.05, 0.46], [-0.32, -0.82, 0.34], [0.33, -0.84, 0.34]],
        [[-0.06, -1.12, 0.36], [-0.32, -0.9, 0.24], [0.28, -0.92, 0.24]],
        [[-0.14, -1.24, 0.16], [-0.36, -0.98, 0.11], [0.2, -1.02, 0.12]],
    ]
    LEAVES.forEach((leaf, i) => {
        c.fillStyle = P[i]
        for (const [a, b, r] of leaf) {
            c.beginPath()
            c.arc(x + a * s, y + b * s, r * s, 0, 7)
            c.fill()
        }
    })
}

/** 小房子 */
export function house(c: Ctx, x: number, y: number, s: number, i: number) {
    const n = night(x),
        W1 = s * 1.5,
        h = s * 0.72,
        wall = n > 0.4 ? '#39406F' : ['#F5EBDD', '#EADFD0', '#F7F2EA'][i % 3],
        roof = n > 0.4 ? '#1B2149' : ['#4C5B66', '#7A4A41', '#3F5A62'][i % 3]
    c.fillStyle = wall
    c.fillRect(x - W1 / 2, y - h, W1, h)
    c.fillStyle = 'rgba(20,30,50,.1)'
    c.fillRect(x + W1 * 0.2, y - h, W1 * 0.3, h)
    c.fillStyle = roof
    c.beginPath()
    c.moveTo(x - W1 * 0.62, y - h + 2)
    c.lineTo(x - W1 * 0.38, y - h - s * 0.52)
    c.lineTo(x + W1 * 0.38, y - h - s * 0.52)
    c.lineTo(x + W1 * 0.62, y - h + 2)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,.16)'
    c.fillRect(x - W1 * 0.37, y - h - s * 0.52, W1 * 0.74, s * 0.07)
    const lit = n > 0.1 || uAt(x) > 3.7
    c.fillStyle = lit ? '#FFD98A' : '#7FA6B5'
    for (const q of [-0.3, 0.02]) c.fillRect(x + W1 * q, y - h * 0.72, s * 0.26, s * 0.26)
    c.fillStyle = n > 0.4 ? '#242A55' : '#8B6A50'
    c.fillRect(x + W1 * 0.3, y - h * 0.62, s * 0.22, h * 0.62)
}

/** 雲 */
export function cloud(c: Ctx, x: number, y: number, s: number) {
    const B = [
            [-88, 2, 24],
            [-46, -18, 36],
            [8, -32, 46],
            [58, -14, 34],
            [98, 4, 22],
        ],
        draw = (dx: number, dy: number) => {
            c.beginPath()
            for (const [a, b, r] of B) {
                c.moveTo(x + (a + dx + r) * s, y + (b + dy) * s)
                c.arc(x + (a + dx) * s, y + (b + dy) * s, r * s, 0, 7)
            }
            c.rect(x - 106 * s, y + (dy - 2) * s, 212 * s, 24 * s)
        }
    const v = uAt(x)
    c.save()
    c.beginPath()
    c.rect(x - 150 * s, y - 100 * s, 300 * s, 122 * s)
    c.clip()
    draw(0, 0)
    c.fillStyle = col('cloud', v)
    c.fill()
    c.fillStyle = col('sky0', v, 0.2)
    c.fill()
    c.clip()
    draw(-7, -12)
    c.fillStyle = col('cloud', v)
    c.fill()
    c.restore()
}

/** 封面的海：右邊靠到岸上 */
export function openSea(c: Ctx, H: number, t: number) {
    const y0 = H * 0.672
    if (!view.plane || view.cam > W * 1.1) return
    const edge = (y: number) => {
            const q = (y - y0) / (H - y0)
            return W * (0.78 + 0.25 * Math.pow(q, 0.55)) + Math.sin(q * 13) * 9 * q - view.cam
        },
        area = (d: number) => {
            c.beginPath()
            c.moveTo(-10, y0)
            for (let y = y0; y <= H + 8; y += 6) c.lineTo(edge(y) + d * (0.15 + (y - y0) / (H - y0)), y)
            c.lineTo(-10, H + 8)
            c.closePath()
        }
    c.fillStyle = '#E9D5A6'
    area(38)
    c.fill()
    c.fillStyle = '#F8F0DF'
    area(9)
    c.fill()
    c.save()
    area(0)
    c.clip()
    const g = c.createLinearGradient(0, y0, 0, H)
    g.addColorStop(0, '#8FBDB9')
    g.addColorStop(0.22, '#4F93A0')
    g.addColorStop(1, '#1F5470')
    c.fillStyle = g
    c.fillRect(-10, y0, W + 20, H - y0)
    for (let r = 0; r < 15; r++) {
        const q = r / 14,
            yy = y0 + 8 + Math.pow(q, 1.5) * (H - y0),
            gap = 70 + q * 150,
            am = 2 + q * 9
        for (let k = -1; k < W / gap + 2; k++) {
            const h = rnd(r * 37 + k)
            if (h < 0.3) continue
            const x = k * gap + h * gap * 0.6 - ((view.cam * (0.6 + 0.4 * q) + t * (5 + q * 14) * (r % 2 ? 1 : -1)) % gap),
                w = gap * (0.35 + 0.4 * h)
            if (yy > H * 0.862 && yy < H * 0.965 && x + w / 2 > W * 0.27 - view.cam && x - w / 2 < W * 0.73 - view.cam) continue
            c.strokeStyle = h > 0.72 ? 'rgba(248,240,223,.75)' : 'rgba(20,62,86,.32)'
            c.lineWidth = 1.6 + q * 3.4
            c.lineCap = 'round'
            c.beginPath()
            c.moveTo(x - w / 2, yy)
            c.quadraticCurveTo(x - w / 4, yy - am, x, yy)
            c.quadraticCurveTo(x + w / 4, yy + am * 0.7, x + w / 2, yy)
            c.stroke()
        }
    }
    c.restore()
    // 小島和漁船
    const ix = W * 0.16 - view.cam * 0.9
    if (ix > -200) {
        c.fillStyle = '#6F9A8B'
        c.beginPath()
        c.moveTo(ix - 120, y0 + 7)
        c.quadraticCurveTo(ix - 70, y0 - 34, ix - 20, y0 - 22)
        c.quadraticCurveTo(ix + 30, y0 - 46, ix + 130, y0 + 7)
        c.fill()
        c.fillStyle = '#4C7F68'
        c.beginPath()
        c.moveTo(ix - 120, y0 + 7)
        c.quadraticCurveTo(ix - 50, y0 - 12, ix + 20, y0 - 8)
        c.quadraticCurveTo(ix + 70, y0 - 10, ix + 130, y0 + 7)
        c.fill()
    }
    const bx = W * 0.3 - view.cam + t * 5,
        by = H * 0.79 + Math.sin(t * 1.8) * 2
    at(c, bx, by, Math.sin(t * 1.5) * 0.012, 1, () => {
        c.fillStyle = 'rgba(248,240,223,.85)'
        box(c, -118, 14, 190, 5, 3)
        c.fill()
        c.fillStyle = '#F7EDD8'
        c.beginPath()
        c.moveTo(-62, -8)
        c.lineTo(76, -16)
        c.lineTo(56, 16)
        c.lineTo(-52, 16)
        c.fill()
        c.fillStyle = '#C8432F'
        c.beginPath()
        c.moveTo(-57, 5)
        c.lineTo(63, 4)
        c.lineTo(56, 16)
        c.lineTo(-52, 16)
        c.fill()
        c.fillStyle = '#F7EDD8'
        c.fillRect(-34, -40, 46, 32)
        c.fillStyle = '#2F5D73'
        c.fillRect(-38, -45, 54, 7)
        c.fillStyle = '#2F4752'
        c.fillRect(-26, -33, 13, 13)
        c.fillRect(-6, -33, 13, 13)
        c.strokeStyle = '#4B3A30'
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(34, -12)
        c.lineTo(34, -70)
        c.moveTo(34, -66)
        c.lineTo(72, -17)
        c.stroke()
        c.fillStyle = '#C8432F'
        c.fillRect(36, -70, 20, 12)
    })
}

/** 路後面的草地 */
export function ground(c: Ctx, H: number) {
    c.fillStyle = fillX(c, 'gr0')
    c.beginPath()
    c.moveTo(0, H)
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, track(x + view.cam, H) - 34)
    c.lineTo(W + 8, H)
    c.fill()
    for (let i = Math.floor((view.cam - 60) / 23); i * 23 < view.cam + W + 60; i++) {
        const x = i * 23 + rnd(i) * 18 - view.cam,
            y = track(x + view.cam, H) - 32,
            h = 8 + rnd(i + 5) * 13
        c.strokeStyle = col('near2', uAt(x), 0.8)
        c.lineWidth = 3
        c.lineCap = 'round'
        for (const s of [-1, 0, 1]) {
            c.beginPath()
            c.moveTo(x + s * 3, y + 3)
            c.quadraticCurveTo(x + s * 4, y - h * 0.5, x + s * 8, y - h)
            c.stroke()
        }
    }
}

/** 鐵軌或馬路 */
export function way(c: Ctx, H: number) {
    const run = (a: number, b: number, road: boolean) => {
        const x0 = Math.max(-10, a - view.cam),
            x1 = Math.min(W + 10, b - view.cam)
        if (x1 <= x0) return
        const line = (o: number) => {
            for (let x = x0; x <= x1 + 0.1; x = Math.min(x + 8, x1)) {
                c.lineTo(x, track(x + view.cam, H) + o)
                if (x >= x1) break
            }
        }
        c.save()
        c.beginPath()
        c.rect(x0, 0, x1 - x0, H)
        c.clip()
        const n = night((x0 + x1) / 2)
        c.fillStyle = road ? (n > 0.5 ? '#2C3252' : '#77787A') : n > 0.5 ? '#3B3F63' : '#A59A8B'
        c.beginPath()
        c.moveTo(x0, track(x0 + view.cam, H) + (road ? -12 : 2))
        line(road ? -12 : 2)
        c.lineTo(x1, track(x1 + view.cam, H) + 32)
        for (let x = x1; x >= x0; x -= 8) c.lineTo(x, track(x + view.cam, H) + 32)
        c.fill()
        if (road) {
            c.strokeStyle = '#F4F1E8'
            c.lineWidth = 3.5
            c.beginPath()
            line(-7)
            c.stroke()
            c.beginPath()
            line(27)
            c.stroke()
            c.setLineDash([44, 34])
            c.lineDashOffset = x0 + view.cam
            c.lineWidth = 4
            c.beginPath()
            line(10)
            c.stroke()
            c.setLineDash([])
            for (let i = Math.floor((x0 + view.cam) / 74); i * 74 < x1 + view.cam; i++) {
                const x = i * 74 - view.cam,
                    y = track(x + view.cam, H) - 12
                c.fillStyle = '#E9ECEA'
                c.fillRect(x - 3, y - 24, 6, 24)
            }
            c.strokeStyle = '#DDE3E2'
            c.lineWidth = 7
            c.beginPath()
            line(-32)
            c.stroke()
            c.strokeStyle = '#AEB8B9'
            c.lineWidth = 2
            c.beginPath()
            line(-29)
            c.stroke()
        } else {
            for (let i = Math.floor((x0 + view.cam) / 8); i * 8 < x1 + view.cam; i++) {
                const x = i * 8 - view.cam
                c.fillStyle = rnd(i) > 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(50,40,40,.24)'
                c.fillRect(x + rnd(i + 1) * 6, track(x + view.cam, H) + 6 + rnd(i + 2) * 22, 4, 3)
            }
            for (let i = Math.floor((x0 + view.cam) / 32); i * 32 < x1 + view.cam + 32; i++) {
                const x = i * 32 - view.cam,
                    y = track(x + view.cam, H)
                c.fillStyle = '#5C4636'
                c.beginPath()
                c.moveTo(x, y + 3)
                c.lineTo(x + 13, y + 3)
                c.lineTo(x + 8, y + 23)
                c.lineTo(x - 6, y + 23)
                c.fill()
                c.fillStyle = 'rgba(255,230,200,.16)'
                c.fillRect(x, y + 3, 13, 3)
            }
            for (const o of [3, 17]) {
                c.strokeStyle = '#59636A'
                c.lineWidth = 6
                c.beginPath()
                line(o + 2)
                c.stroke()
                c.strokeStyle = '#E9EEF0'
                c.lineWidth = 2.5
                c.beginPath()
                line(o)
                c.stroke()
            }
        }
        c.restore()
    }
    for (const r of view.runs) run(r.from, r.to, r.vehicle !== 'train')
}

/** 小山與隧道：在裡面換交通工具 */
export function tunnel(c: Ctx, X: number, H: number) {
    const x = X - view.cam
    if (x < -300 || x > W + 300) return
    const y = track(X, H) + 30,
        v = uAt(x),
        top = (q: number) => y - 226 * Math.pow(Math.max(0, 1 - (q / 236) ** 2), 0.62)
    for (let i = 0; i < 13; i++) {
        const q = (i / 12 - 0.5) * 330
        conifer(c, x + q, top(q) + 8, 26 + rnd(i + 4) * 18, 'tree', x + q)
    }
    const g = flat(c, 0, y - 262, 0, y)
    g.addColorStop(0, col('near', v))
    g.addColorStop(1, col('tree', v))
    c.fillStyle = g
    c.beginPath()
    c.moveTo(x - 236, y)
    for (let q = -236; q <= 236; q += 4) c.lineTo(x + q, top(q))
    c.fill()
    for (let i = 0; i < 26; i++) {
        const q = (rnd(i) - 0.5) * 300,
            yy = top(q) + 30 + rnd(i + 9) * 40
        c.strokeStyle = col('near2', v, 0.8)
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(x + q - 6, yy)
        c.lineTo(x + q - 9, yy - 10)
        c.moveTo(x + q, yy)
        c.lineTo(x + q + 3, yy - 13)
        c.stroke()
    }
    for (const s of [-1, 1]) {
        const px = x + s * PORTAL,
            R = 56,
            h = 106
        c.fillStyle = '#B4AEA3'
        c.beginPath()
        c.moveTo(px - R - 20, y)
        c.lineTo(px - R - 20, y - h)
        c.arc(px, y - h, R + 20, Math.PI, 0)
        c.lineTo(px + R + 20, y)
        c.fill()
        c.strokeStyle = 'rgba(60,55,55,.32)'
        c.lineWidth = 2
        for (let a = 0; a <= 10; a++) {
            const q = Math.PI + (a / 10) * Math.PI
            c.beginPath()
            c.moveTo(px + R * Math.cos(q), y - h + R * Math.sin(q))
            c.lineTo(px + (R + 20) * Math.cos(q), y - h + (R + 20) * Math.sin(q))
            c.stroke()
        }
        for (const e of [-1, 1])
            for (let k = 1; k < 5; k++) {
                c.beginPath()
                c.moveTo(px + e * R, y - h + k * 26)
                c.lineTo(px + e * (R + 20), y - h + k * 26)
                c.stroke()
            }
        const d = c.createLinearGradient(px - R, 0, px + R, 0)
        d.addColorStop(s < 0 ? 1 : 0, '#0B1015')
        d.addColorStop(s < 0 ? 0 : 1, '#2B343C')
        c.fillStyle = d
        c.beginPath()
        c.moveTo(px - R, y)
        c.lineTo(px - R, y - h)
        c.arc(px, y - h, R, Math.PI, 0)
        c.lineTo(px + R, y)
        c.fill()
    }
}

/** 路燈 */
export function lampost(c: Ctx, x: number, y: number, h: number) {
    c.fillStyle = '#3F545E'
    c.fillRect(x - 4, y - h, 8, h)
    c.fillRect(x - 11, y - 8, 22, 8)
    const n = clamp(uAt(x) - 3.6)
    if (n > 0) {
        const g = c.createRadialGradient(x, y - h - 10, 4, x, y - h - 10, 90)
        g.addColorStop(0, `rgba(255,220,140,${0.7 * n})`)
        g.addColorStop(1, 'rgba(255,220,140,0)')
        c.fillStyle = g
        c.fillRect(x - 90, y - h - 100, 180, 180)
    }
    c.fillStyle = n > 0 ? '#FFE9AE' : '#F6F1E2'
    c.beginPath()
    c.arc(x, y - h - 12, 15, 0, 7)
    c.fill()
    c.fillStyle = '#3F545E'
    c.beginPath()
    c.arc(x, y - h - 14, 17, Math.PI * 1.08, Math.PI * 1.92)
    c.fill()
}
