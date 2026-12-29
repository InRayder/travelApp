/** 小挑戰用的照片：裁成正方形、算顏色、挑一格。全部在手機上算，不上傳 */
import { dollSvg, shade } from '../../mascot/doll'
import { CITY, NIGHT } from '../parts'

export const SIZE = 720
export const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('這張照片打不開，換一張試試。')); i.src = src })
const canvas = (n = SIZE) => { const c = document.createElement('canvas'); c.width = c.height = n; return { c, g: c.getContext('2d', { willReadFrequently: true })! } }
export async function toSquare(src: Blob | string): Promise<string> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src)
  try {
    const im = await loadImg(url), { c, g } = canvas(), w = im.naturalWidth || SIZE, h = im.naturalHeight || SIZE, m = Math.min(w, h)
    g.drawImage(im, (w - m) / 2, (h - m) / 2, m, m, 0, 0, SIZE, SIZE)
    return c.toDataURL('image/jpeg', .82)
  } finally { if (typeof src !== 'string') URL.revokeObjectURL(url) }
}
/** 圈圈的半徑，佔照片寬度多少 */
export const RING = .17
/** 圈圈裡有幾成是這個顏色：看色相、飽和度和亮度。d 是 RGBA */
export function colorPct(d: ArrayLike<number>, w: number, pos: [number, number], a: number, b: number): number {
  const r = w * RING, cx = pos[0] * w, cy = pos[1] * w, h = d.length / 4 / w
  let n = 0, k = 0
  for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, cy + r); y += 2) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, cx + r); x += 2) {
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
    n++
    const i = (y * w + x) * 4, R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255, M = Math.max(R, G, B), D = M - Math.min(R, G, B)
    // 藍天和樹蔭比較淡，不要求很鮮豔
    if (M < .2 || D / M < (a > 60 ? .22 : .42)) continue
    const hue = (M === R ? 60 * ((G - B) / D) : M === G ? 60 * ((B - R) / D) + 120 : 60 * ((R - G) / D) + 240), at = hue < -30 ? hue + 360 : hue
    if ((at >= a && at <= b) || (at - 360 >= a && at - 360 <= b)) k++
  }
  return n ? Math.round(k / n * 100) : 0
}
export async function pctOf(url: string, pos: [number, number], a: number, b: number): Promise<number> {
  const { g } = canvas()
  g.drawImage(await loadImg(url), 0, 0, SIZE, SIZE)
  return colorPct(g.getImageData(0, 0, SIZE, SIZE).data, SIZE, pos, a, b)
}
/** n×n 格裡挑一格。flip 是挑左右翻過來看得出來的，不然挑東西最多、最好認的 */
export async function pickTile(url: string, n: number, flip: boolean): Promise<number> {
  const { g } = canvas(), t = SIZE / n, rank: [number, number][] = []
  g.drawImage(await loadImg(url), 0, 0, SIZE, SIZE)
  for (let i = 0; i < n * n; i++) {
    const d = g.getImageData(i % n * t, Math.floor(i / n) * t, t, t).data
    let s = 0
    for (let y = 0; y < t; y += 4) for (let x = 0; x < t / 2; x += 4) { const a = (y * t + x) * 4, b = flip ? (y * t + t - 1 - x) * 4 : (y * t + x + Math.floor(t / 2)) * 4; for (let k = 0; k < 3; k++) s += Math.abs(d[a + k] - d[b + k]) }
    rank.push([s, i])
  }
  rank.sort((a, b) => b[0] - a[0])
  return rank[Math.floor(Math.random() * Math.min(rank.length, n))][1]
}
/** 把他的影子藏進照片裡：找東西多的地方，太空的一眼就看到。回傳新照片和位置（0 到 1） */
export async function hideHim(url: string): Promise<{ url: string; pos: [number, number] }> {
  const { c, g } = canvas(), h = SIZE * .15, w = h * .84, best = { s: -1, x: 0, y: 0, m: 0 }
  g.drawImage(await loadImg(url), 0, 0, SIZE, SIZE)
  for (let i = 0; i < 14; i++) {
    const x = SIZE * (.12 + Math.random() * .76), y = SIZE * (.12 + Math.random() * .76), d = g.getImageData(x - w / 2, y - h / 2, w, h).data
    let a = 0, b = 0, n = 0
    for (let k = 0; k < d.length; k += 64) { const v = d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; a += v; b += v * v; n++ }
    const m = a / n, s = Math.min(45, Math.sqrt(Math.max(0, b / n - m * m))) + Math.random() * 12
    if (s > best.s) Object.assign(best, { s, x, y, m })
  }
  const svg = shade(dollSvg({}), best.m < 95 ? '#CFC8EA' : '#2B2A45')
  g.globalAlpha = .5
  g.drawImage(await loadImg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`), best.x - w / 2, best.y - h / 2, w, h)
  return { url: c.toDataURL('image/jpeg', .85), pos: [best.x / SIZE, best.y / SIZE] }
}
/** 範例行程用的照片 */
export function samplePic(k: 'color' | 'view', c = '#C8372D'): string {
  const box = `<g transform="translate(118 116)" stroke="#2E2C29" stroke-width="3"><rect x="6" y="128" width="80" height="18" rx="4" fill="#4A463F"/><rect x="12" y="24" width="68" height="106" fill="${c}"/><path d="M4 26q0-26 42-26t42 26z" fill="${c}"/><rect x="26" y="42" width="40" height="8" rx="4" fill="#2E2C29"/></g>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="25 0 280 280">${k === 'color' ? CITY() + box : NIGHT()}</svg>`)}`
}
