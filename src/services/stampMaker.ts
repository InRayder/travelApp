/** 照片檔 → 印章線條：讀檔、縮小、丟給 Worker 算。照片不上傳，也不留存。 */
import { inkWithFallback, newStampMemo, runStampEngine, type StampInk, type StampLineOptions, type StampPixels } from '../utils/stampEngine'
import { ART_SIZE, cropPhoto, loadImage } from '../utils/stampDraw'

const MAX_SIDE = 1600

export async function readPhoto(file: File): Promise<HTMLCanvasElement> {
    const url = URL.createObjectURL(file)
    try {
        const img = await loadImage(url)
        const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
        const c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(img.naturalWidth * k))
        c.height = Math.max(1, Math.round(img.naturalHeight * k))
        const g = c.getContext('2d')
        if (!g) throw new Error('這個瀏覽器不能畫圖')
        // 透明的圖當白底，不然透明處會變黑色
        g.fillStyle = '#fff'
        g.fillRect(0, 0, c.width, c.height)
        g.drawImage(img, 0, 0, c.width, c.height)
        return c
    } finally {
        URL.revokeObjectURL(url)
    }
}

let worker: Worker | null | undefined
let seq = 0
const memo = newStampMemo()
/** 照片和範圍沒變就用同一個編號，算過的步驟可以接著用 */
let last: { photo: HTMLCanvasElement | null; at: string; key: number } = { photo: null, at: '', key: 0 }
const waiting = new Map<number, (r: StampInk | null) => void>()

function getWorker(): Worker | null {
    if (worker !== undefined) return worker
    try {
        worker = new Worker(new URL('../utils/stampWorker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (e: MessageEvent<{ id: number; r?: StampInk }>) => {
            waiting.get(e.data.id)?.(e.data.r || null)
            waiting.delete(e.data.id)
        }
        worker.onerror = () => {
            worker = null
            waiting.forEach(done => done(null))
            waiting.clear()
        }
    } catch {
        worker = null
    }
    return worker
}

/** Worker 開不起來（舊瀏覽器）就直接算，會慢一點但結果一樣 */
async function run(key: number, img: StampPixels, o: StampLineOptions): Promise<StampInk> {
    const w = getWorker()
    if (w) {
        const r = await new Promise<StampInk | null>(resolve => {
            const id = ++seq
            waiting.set(id, resolve)
            w.postMessage({ id, key, img, o })
        })
        if (r) return r
    }
    return runStampEngine(img, o, memo, key)
}

export function makeInk(photo: HTMLCanvasElement, crop: { cx: number; cy: number; zoom: number }, o: StampLineOptions) {
    const at = `${crop.cx}|${crop.cy}|${crop.zoom}`
    if (last.photo !== photo || last.at !== at) last = { photo, at, key: last.key + 1 }
    const { key } = last
    const g = cropPhoto(photo, crop.cx, crop.cy, crop.zoom).getContext('2d')!
    const { width, height, data } = g.getImageData(0, 0, ART_SIZE, ART_SIZE)
    return inkWithFallback(opts => run(key, { width, height, data }, opts), o)
}
