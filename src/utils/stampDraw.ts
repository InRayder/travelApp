/** 印章的裁切、上色、外框和印泥質感（canvas）。線條怎麼來見 stampEngine.ts。 */
import type { StampInk } from './stampEngine'

export type StampFrame = 'round' | 'post' | 'none'
export const STAMP_FRAMES: { id: StampFrame; label: string }[] = [
    { id: 'round', label: '圓章' }, { id: 'post', label: '方章' }, { id: 'none', label: '無框' },
]
export const STAMP_INKS: { id: string; label: string }[] = [
    { id: '#B5302A', label: '朱紅' }, { id: '#1F3F77', label: '藏青' }, { id: '#1F5A3F', label: '墨綠' }, { id: '#2A2A2E', label: '墨黑' },
]
/** 線條圖的邊長：夠清楚，手機也算得動 */
export const ART_SIZE = 480
/** 整顆章的邊長 */
export const STAMP_SIZE = 720
export const MAX_STAMP_NAME = 16

export interface StampLook { name: string; date: string; frame: StampFrame; ink: string }

/** 日期欄位（2027-01-04）→ 章上的寫法（2027.01.04） */
export const stampDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.replace(/-/g, '.') : '')

function canvasOf(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) throw new Error('這個瀏覽器不能畫圖')
    g.imageSmoothingQuality = 'high'
    return [c, g]
}

/** 裁切範圍：中心 (0～1)、放大倍率 → 原圖上的正方形，不超出照片 */
export function cropRect(w: number, h: number, cx: number, cy: number, zoom: number) {
    const size = Math.min(w, h) / Math.max(1, zoom)
    return { x: Math.min(w - size, Math.max(0, cx * w - size / 2)), y: Math.min(h - size, Math.max(0, cy * h - size / 2)), size }
}

export function cropPhoto(photo: HTMLCanvasElement, cx: number, cy: number, zoom: number, size = ART_SIZE): HTMLCanvasElement {
    const [c, g] = canvasOf(size)
    const r = cropRect(photo.width, photo.height, cx, cy, zoom)
    g.drawImage(photo, r.x, r.y, r.size, r.size, 0, 0, size, size)
    return c
}

/** 線條存成黑色＋透明度，之後換印泥色不用重算 */
export function inkToArt(r: StampInk): HTMLCanvasElement {
    const [c, g] = canvasOf(r.w)
    const img = g.createImageData(r.w, r.h)
    for (let i = 0; i < r.ink.length; i++) img.data[i * 4 + 3] = r.ink[i] * 255
    g.putImageData(img, 0, 0)
    return c
}

/** 細修的一筆：畫線、直線、圈起來塗黑、擦掉。座標和筆寬都是線條圖邊長的比例（0～1） */
export interface StampOp { kind: 'pen' | 'line' | 'fill' | 'erase'; w: number; pts: [number, number][] }

/** 把細修照順序畫到線條圖上 */
export function drawOps(art: HTMLCanvasElement, ops: StampOp[]) {
    const g = art.getContext('2d'), n = art.width
    if (!g) return
    for (const { kind, w, pts } of ops) {
        if (!pts.length) continue
        g.save()
        g.globalCompositeOperation = kind === 'erase' ? 'destination-out' : 'source-over'
        g.fillStyle = g.strokeStyle = '#000'
        g.lineCap = g.lineJoin = 'round'
        g.lineWidth = w * n
        g.beginPath()
        g.moveTo(pts[0][0] * n, pts[0][1] * n)
        if (kind === 'fill' || kind === 'line') pts.slice(1).forEach(p => g.lineTo(p[0] * n, p[1] * n))
        // 用中點接成曲線，手畫的線比較順
        else for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i]
            g.quadraticCurveTo(a[0] * n, a[1] * n, (a[0] + b[0]) / 2 * n, (a[1] + b[1]) / 2 * n)
        }
        if (kind === 'fill') { g.closePath(); g.fill() }
        else {
            const end = pts[pts.length - 1]
            g.lineTo(end[0] * n + .01, end[1] * n) // 只點一下也會有一個圓點
            g.stroke()
        }
        g.restore()
    }
}

/** 細修記在照片上的位置：換範圍後，畫過的線還是貼著同一個地方 */
type Crop = { x: number; y: number; size: number }
export const opsToPhoto = (ops: StampOp[], r: Crop): StampOp[] => ops.map(o => ({ ...o, w: o.w * r.size, pts: o.pts.map(([x, y]) => [r.x + x * r.size, r.y + y * r.size]) }))
export const opsToArt = (ops: StampOp[], r: Crop): StampOp[] => ops.map(o => ({ ...o, w: o.w / r.size, pts: o.pts.map(([x, y]) => [(x - r.x) / r.size, (y - r.y) / r.size]) }))

/** 線條圖放在章上的位置：[左, 上, 邊長] */
export const artBox = (frame: StampFrame): [number, number, number] => (frame === 'round' ? [84, 84, 552] : frame === 'post' ? [70, 40, 580] : [30, 30, 660])

const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'

function arcText(g: CanvasRenderingContext2D, text: string, r: number, mid: number, flip: boolean) {
    const chars = [...text], widths = chars.map(c => g.measureText(c).width + 5), all = widths.reduce((a, b) => a + b, 0)
    let a = mid + (flip ? 1 : -1) * all / 2 / r
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    chars.forEach((c, i) => {
        const d = widths[i] / r / 2 * (flip ? -1 : 1)
        a += d
        g.save()
        g.rotate(a)
        g.translate(0, -r)
        if (flip) g.rotate(Math.PI)
        g.fillText(c, 0, 0)
        g.restore()
        a += d
    })
}

function fitFont(g: CanvasRenderingContext2D, text: string, start: number, min: number, max: number, gap = 0) {
    for (let s = start; s >= min; s -= 2) {
        g.font = `900 ${s}px ${FONT}`
        if (g.measureText(text).width + [...text].length * gap <= max) return
    }
}

/** 畫出整顆章：線條、外框、地名、日期、印泥的不均勻。背景透明 */
export function drawStamp(art: CanvasImageSource, o: StampLook): HTMLCanvasElement {
    const N = STAMP_SIZE, [c, g] = canvasOf(N), [x, y, size] = artBox(o.frame)
    g.save()
    g.beginPath()
    if (o.frame === 'round') g.arc(360, 360, 258, 0, 7)
    else if (o.frame === 'post') g.rect(70, 70, 580, 490)
    else g.rect(20, 20, 680, 680)
    g.clip()
    g.drawImage(art, x, y, size, size)
    g.restore()
    const date = stampDate(o.date)
    if (o.frame === 'round') {
        g.lineWidth = 9; g.beginPath(); g.arc(360, 360, 346, 0, 7); g.stroke()
        g.lineWidth = 4; g.beginPath(); g.arc(360, 360, 264, 0, 7); g.stroke()
        g.translate(360, 360)
        fitFont(g, o.name, 50, 24, 800, 5)
        arcText(g, o.name, 305, 0, false)
        g.font = `700 40px ${FONT}`
        arcText(g, date, 305, Math.PI, true)
        for (const dx of [-305, 305]) { g.beginPath(); g.arc(dx, 0, 7, 0, 7); g.fill() }
        g.setTransform(1, 0, 0, 1, 0, 0)
    } else if (o.frame === 'post') {
        g.lineWidth = 8; g.strokeRect(44, 44, 632, 632)
        g.lineWidth = 3; g.strokeRect(62, 62, 596, 502)
        g.textBaseline = 'middle'
        fitFont(g, o.name, 50, 22, date ? 370 : 580)
        g.fillText(o.name, 66, 620)
        g.font = `700 32px ${FONT}`
        g.textAlign = 'right'
        g.fillText(date, 654, 620)
    }
    // 全部換成印泥色
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = o.ink
    g.fillRect(0, 0, N, N)
    g.globalCompositeOperation = 'source-over'
    texture(g, N)
    return c
}

/** 印泥濃淡不均：固定亂數，同一顆章每次畫都一樣 */
function texture(g: CanvasRenderingContext2D, N: number) {
    const img = g.getImageData(0, 0, N, N), d = img.data, q = 48
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const M = Array.from({ length: (q + 2) * (q + 2) }, rnd)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4 + 3
        if (!d[i]) continue
        const u = x / N * q, v = y / N * q, a = u | 0, b = v | 0, p = u - a, t = v - b
        const m = (M[b * q + a] * (1 - p) + M[b * q + a + 1] * p) * (1 - t) + (M[(b + 1) * q + a] * (1 - p) + M[(b + 1) * q + a + 1] * p) * t
        d[i] *= Math.min(1, .78 + m * .3) * (rnd() < .035 ? .45 : 1)
    }
    g.putImageData(img, 0, 0)
}

export const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('這張圖片打不開，換一張試試'))
    el.src = src
})

/** 清單用的成品小圖 */
export function stampThumb(art: CanvasImageSource, o: StampLook, size = 360): string {
    const [c, g] = canvasOf(size)
    g.drawImage(drawStamp(art, o), 0, 0, size, size)
    return c.toDataURL('image/png')
}

/** 章上的字型要先載入，不然第一次畫會用到別的字型；載不到（離線）就用系統字型，最多等 1.5 秒 */
export async function stampFontReady(text: string): Promise<void> {
    if (typeof document === 'undefined' || !document.fonts?.load) return
    const load = Promise.all([document.fonts.load(`900 50px ${FONT}`, text), document.fonts.load(`700 40px ${FONT}`, '0123456789.')])
    await Promise.race([load.catch(() => undefined), new Promise(r => setTimeout(r, 1500))])
}
