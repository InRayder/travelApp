/** 票券截圖存檔前的整理。條碼要清楚才掃得到，所以盡量留原圖，太大才縮 */

/** 這麼大以內、瀏覽器都認得的格式，原圖直接留著 */
export const KEEP_BYTES = 3 * 1024 * 1024
const KEEP_TYPES = ['image/png', 'image/jpeg', 'image/webp']
/** 縮圖看總像素，不看長邊：整頁長截圖很高，看長邊會把字縮到看不清楚 */
export const MAX_PIXELS = 6_000_000
const THUMB = 360

/** 縮到不超過 max 個像素，只縮不放大 */
export function fitPixels(w: number, h: number, max: number): [number, number] {
    const k = Math.min(1, Math.sqrt(max / (w * h)))
    return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]
}
export const keepsOriginal = (f: Pick<Blob, 'type' | 'size'>) => f.size <= KEEP_BYTES && KEEP_TYPES.includes(f.type)

/** 全螢幕看票時放大的寬度：至少滿版，而且比剛好放得下時大一倍 */
export function zoomWidth(img: { w: number; h: number }, box: { w: number; h: number }): number {
    return Math.round(Math.max(box.w, Math.min(box.w, box.h * img.w / img.h) * 2))
}

function canvasOf(w: number, h: number) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no canvas')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    return { canvas, ctx }
}

export async function ticketImage(file: Blob): Promise<{ blob: Blob; thumb: string }> {
    const url = URL.createObjectURL(file)
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = reject
            el.src = url
        })
        const w = img.naturalWidth, h = img.naturalHeight
        if (!w || !h) throw new Error('empty image')
        // 小圖：正方形，長截圖取最上面那一段（通常是店名或票名）
        const side = Math.min(w, h), t = canvasOf(THUMB, THUMB)
        t.ctx.drawImage(img, (w - side) / 2, 0, side, side, 0, 0, THUMB, THUMB)
        const thumb = t.canvas.toDataURL('image/jpeg', 0.8)
        if (keepsOriginal(file)) return { blob: file, thumb }
        const [nw, nh] = fitPixels(w, h, MAX_PIXELS), big = canvasOf(nw, nh)
        big.ctx.drawImage(img, 0, 0, nw, nh)
        const blob = await new Promise<Blob>((resolve, reject) => big.canvas.toBlob(b => b ? resolve(b) : reject(new Error('encode')), 'image/jpeg', 0.9))
        return { blob, thumb }
    } finally { URL.revokeObjectURL(url) }
}
