/** 「補拍他的底片」洗照片：看光線、看糊不糊、調亮度和顏色。純函式，全部在手機上算 */
export type SoloFilm = 'plain' | 'sun' | 'blue' | 'mono' | 'raw'
export const SOLO_FILMS: { id: SoloFilm; t: string }[] = [{ id: 'plain', t: '自然' }, { id: 'sun', t: '暖陽' }, { id: 'blue', t: '青空' }, { id: 'mono', t: '黑白' }, { id: 'raw', t: '原本' }]

const lum = (d: ArrayLike<number>, i: number) => d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114
export interface Light { /** 最暗、中間、最亮（0 到 255） */ lo: number; mid: number; hi: number; /** 死白的比例 */ blown: number; /** 很暗的比例 */ dark: number }
/** d 是 RGBA */
export function lightOf(d: ArrayLike<number>): Light {
  const n = d.length / 4, h = new Array<number>(256).fill(0)
  for (let i = 0; i < d.length; i += 4) h[Math.round(lum(d, i))]++
  const at = (p: number) => { let s = 0; for (let v = 0; v < 256; v++) { s += h[v]; if (s >= n * p) return v } return 255 }
  return { lo: at(.005), mid: at(.5), hi: at(.995), blown: h.slice(250).reduce((a, b) => a + b, 0) / n, dark: h.slice(0, 48).reduce((a, b) => a + b, 0) / n }
}
/** 邊緣有多利。照片先縮到寬 480 再算才比得起來。只看最利的那幾塊，背景本來就糊沒關係 */
export function sharpOf(d: ArrayLike<number>, w: number): number {
  const h = d.length / 4 / w, g = Math.max(8, Math.floor(w / 8)), cells: number[] = []
  for (let cy = 0; cy + g <= h; cy += g) for (let cx = 0; cx + g <= w; cx += g) {
    let s = 0, q = 0, n = 0
    for (let y = Math.max(1, cy); y < Math.min(h - 1, cy + g); y++) for (let x = Math.max(1, cx); x < Math.min(w - 1, cx + g); x++) {
      const i = (y * w + x) * 4, v = 4 * lum(d, i) - lum(d, i - 4) - lum(d, i + 4) - lum(d, i - w * 4) - lum(d, i + w * 4)
      s += v; q += v * v; n++
    }
    cells.push(q / n - (s / n) ** 2)
  }
  cells.sort((a, b) => b - a)
  const top = cells.slice(0, Math.max(1, Math.round(cells.length * .1)))
  return top.reduce((a, b) => a + b, 0) / top.length
}
/** 比這個小就是糊了。實際的照片都在 500 以上，手震一兩個像素就掉到這附近 */
export const BLUR = 60

/** 洗照片。暗的拉亮一點、灰的加一點對比，但夜景還是夜景。直接改 d */
export function develop(d: Uint8ClampedArray, w: number, film: SoloFilm, L: Light): void {
  if (film === 'raw') return
  const h = d.length / 4 / w, black = Math.min(L.lo, 28) * .85, white = Math.max(L.hi + (255 - L.hi) * .35, 130), night = L.mid < 48
  const mid = Math.min(1, Math.max(.02, (L.mid - black) / (white - black)))
  // 中間調往剛好的亮度靠一半，太暗、太亮都不硬拉
  const gamma = Math.min(night ? 1 : 1.08, Math.max(night ? .86 : .76, 1 + (Math.log(.45) / Math.log(mid) - 1) * .5))
  const punch = film === 'mono' ? .5 : .3, tint = { plain: [1, 1, 1], sun: [1.045, 1.005, .92], blue: [.965, 1.005, 1.045], mono: [1, 1, 1] }[film], fade = film === 'sun' ? 7 : 0, sat = { plain: 1.08, sun: 1.05, blue: 1.12, mono: 0 }[film]
  // 背光：暗的地方拉亮一點，主角才不會變成一團黑。夜景不動
  const lift = night || film === 'mono' ? 0 : Math.min(.45, L.dark) * 3
  const lut = tint.map(t => Uint8ClampedArray.from({ length: 256 }, (_, v) => {
    const c = Math.min(1, Math.max(0, (v - black) / (white - black))) ** gamma, a = c + lift * c * (1 - c) ** 5, s = a * a * (3 - 2 * a)
    return fade + (a + (s - a) * punch * (a < .5 && lift ? Math.max(0, 1 - lift) : 1)) * t * (255 - fade)
  }))
  for (let i = 0; i < d.length; i += 4) {
    const x = (i / 4 % w) / w - .5, y = Math.floor(i / 4 / w) / h - .5, far = .28 * Math.max(0, x * x + y * y - .16)
    // 本來就很鮮豔的（花、招牌）少動一點，不然花瓣的紋路會不見
    const keep = film === 'mono' ? 0 : .75 * ((Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255) ** 1.5
    const r = lut[0][d[i]] * (1 - keep) + d[i] * keep, g = lut[1][d[i + 1]] * (1 - keep) + d[i + 1] * keep, b = lut[2][d[i + 2]] * (1 - keep) + d[i + 2] * keep, m = r * .299 + g * .587 + b * .114
    // 白牆、陰天的角落不壓暗，不然看起來髒髒的
    const v = 1 - far * (1 - (m / 255) ** 2)
    // 已經很鮮豔的少加一點，臉和招牌才不會爆色
    const k = sat <= 1 ? sat : 1 + (sat - 1) * (1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 255)
    d[i] = (m + (r - m) * k) * v; d[i + 1] = (m + (g - m) * k) * v; d[i + 2] = (m + (b - m) * k) * v
  }
}
