/** 阿琵貼紙的白邊：照這一套的輪廓往外描一圈，畫成一張圖墊在下面。同一套只算一次 */
import { dollBox, dollSvg } from '../mascot/doll'
import { outfitKey, type Outfit } from '../../utils/wardrobe'

const EDGE = 7, SCALE = 1.5
const done = new Map<string, Promise<string>>()

/** 畫不出來時是空字串，貼紙照樣能用，只是沒有白邊 */
export function apBack(on: Outfit): Promise<string> {
    const key = outfitKey(on)
    let job = done.get(key)
    if (!job) done.set(key, job = draw(on).catch(e => { console.warn('[journal] 白邊沒有畫好', e); done.delete(key); return '' }))
    return job
}

async function draw(on: Outfit): Promise<string> {
    const [, , w, h] = dollBox(on), im = new Image()
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(dollSvg(on))}`
    await im.decode()
    const canvas = () => { const c = document.createElement('canvas'); c.width = Math.ceil(w * SCALE); c.height = Math.ceil(h * SCALE); return [c, c.getContext('2d')!] as const }
    const [shape, s] = canvas(), [out, o] = canvas()
    s.drawImage(im, 0, 0, shape.width, shape.height)
    s.globalCompositeOperation = 'source-in'
    s.fillStyle = '#fff'
    s.fillRect(0, 0, shape.width, shape.height)
    for (const r of [EDGE / 2, EDGE]) for (let a = 0; a < 28; a++) o.drawImage(shape, Math.cos(a / 28 * 2 * Math.PI) * r * SCALE, Math.sin(a / 28 * 2 * Math.PI) * r * SCALE)
    return out.toDataURL('image/png')
}
