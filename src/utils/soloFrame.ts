/** 「昨天的旅人」小挑戰的算法：補拍底片的構圖、拼圖。純函式 */
import type { SoloFrameId } from '../data/soloClues'

/** 圈起來的主角：左、上、右、下（0 到 1） */
export type Ring = [number, number, number, number]
const near = (x: number, y: number, at: number[], b?: Ring) => {
  // 高高的塔、長長的船：整條壓在線上就算，不用正中間那一點
  const w = b ? b[2] - b[0] : 0, h = b ? b[3] - b[1] : 0, long = (v: number, half: number) => Math.max(0, Math.abs(v) - Math.max(0, half))
  return Math.min(...at.flatMap(p => at.map(q => Math.hypot(long(x - p, w > h * 1.5 ? (w - h) / 2 : 0), long(y - q, h > w * 1.5 ? (h - w) / 2 : 0)))))
}
/** 點的地方（0 到 1，大部分只有主角一個）離這種構圖該在的樣子多遠，0 是剛好。有圈主角的話 b 是它的大小 */
export function frameOff(id: SoloFrameId, pts: number[][], b?: Ring): number {
  const [[x, y], [x2, y2] = [x, y], [x3, y3] = [x, y]] = pts
  const mid = Math.hypot(x - .5, y - .5), dot = near(x, y, [1 / 3, 2 / 3], b)
  switch (id) {
    case 'thirds': return dot
    case 'center': return mid
    case 'mirror': return Math.abs(x - .5)
    // 線要從畫面邊邊進來，而且夠長
    case 'lead': { const a = clip(x2), c = clip(y2); return Math.max(Math.min(dot, mid), Math.min(a, 1 - a, c, 1 - c) - .1, .42 - Math.hypot(a - x, c - y)) }
    // 滑梯的兩頭：夠斜、夠長
    case 'diag': return Math.max(0, (Math.abs(Math.atan2(Math.abs(y2 - y), Math.abs(x2 - x)) * 180 / Math.PI - 45) - 10) / 120, .5 - Math.hypot(x2 - x, y2 - y))
    case 'frame': return Math.max(0, mid - .12)
    // 中間要空著，主角也不能太大
    case 'space': return b ? Math.max(0, .12 - Math.max(b[0] - .5, .5 - b[2], b[1] - .5, .5 - b[3]), sizeOf(b) - .12) : Math.max(0, .28 - Math.max(Math.abs(x - .5), Math.abs(y - .5)))
    case 'layer': return Math.max(0, y - .55)
    // 三角形太扁就像一直線，太小就只是一團
    case 'tri': { const L = Math.max(Math.hypot(x2 - x, y2 - y), Math.hypot(x3 - x, y3 - y), Math.hypot(x3 - x2, y3 - y2)) || 1e-6; return Math.max(0, .38 - Math.abs((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / L / L, .32 - L) }
    case 'spiral': return near(x, y, [SPIRAL, 1 - SPIRAL], b)
    case 'small': return Math.max(0, Math.abs(y2 - y) - .2)
    case 'low': return Math.max(0, .7 - y)
    // 看的那一邊要明顯比較空
    case 'look': return Math.max(0, .68 - (x2 >= x ? 1 - x : x))
    case 'odd': return dot
  }
}
const clip = (v: number) => Math.min(1, Math.max(0, v)), sizeOf = (b: Ring) => (b[2] - b[0]) * (b[3] - b[1])
/** 圈了主角才說得出來的提醒：切到了、太大、太小 */
export function ringTip(id: SoloFrameId, b: Ring): string {
  // 前景、框中框的主角在後面，被擋到、超出去都正常
  if (id !== 'layer' && id !== 'frame' && Math.min(b[0], b[1], 1 - b[2], 1 - b[3]) < .015) return '主角碰到照片的邊了。退後兩步再拍，四周留一點空會更好看。'
  if (id === 'center' && sizeOf(b) < .06) return '主角有點小。往前走幾步，讓它大一點。'
  if (['thirds', 'spiral', 'odd', 'space'].includes(id) && sizeOf(b) > (id === 'space' ? .2 : .4)) return '主角太大，擺不出位置。退後幾步再拍。'
  return ''
}
/** 黃金螺旋的中心，從近的那一邊算 */
export const SPIRAL = .276
/** 這麼近就算對準了 */
export const FRAME_OK = .09

/** 從 iw×ih 的照片裡裁一塊，ar 是寬除以高，z 是放大幾倍；中心會夾在照片裡面 */
export function cropOf(iw: number, ih: number, ar: number, z: number, cx: number, cy: number) {
  const w = Math.min(iw, ih * ar) / z, h = w / ar, fit = (c: number, n: number, m: number) => Math.min(1 - n / m / 2, Math.max(n / m / 2, c))
  const x = fit(cx, w, iw), y = fit(cy, h, ih)
  return { w, h, cx: x, cy: y, x: x * iw - w / 2, y: y * ih - h / 2 }
}

/** 打散的拼圖：每一塊都不在原來的位置 */
export function mixTiles(n: number, r: () => number = Math.random): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  // 只跟前面的換（Sattolo），所以沒有一塊會留在原地
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * i); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** 手機歪了幾度，順時針是正的；平放或朝天看不出來就是 null。angle 是畫面自己轉了幾度 */
export function rollOf(beta: number, gamma: number, angle: number): number | null {
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180, x = Math.cos(b) * Math.sin(g), y = Math.sin(b)
  if (Math.hypot(x, y) < .5) return null
  const r = Math.atan2(x, y) * 180 / Math.PI + angle
  return ((r + 540) % 360) - 180
}
/** 照片轉 deg 度後要放大幾倍，四個角才不會露出空白 */
export function turnScale(w: number, h: number, deg: number): number {
  const a = Math.abs(deg) * Math.PI / 180
  return Math.cos(a) + Math.sin(a) * Math.max(w / h, h / w)
}
/** 整張照片上的圈，換成裁完的畫面上的 */
export const ringIn = (b: Ring, iw: number, ih: number, c: ReturnType<typeof cropOf>): Ring => [(b[0] * iw - c.x) / c.w, (b[1] * ih - c.y) / c.h, (b[2] * iw - c.x) / c.w, (b[3] * ih - c.y) / c.h]
/** 幫忙裁：pts 是點在整張照片的哪裡（0 到 1）。找放大最少、又對得準的裁法；裁越少越好，不然屋頂、燈光會被切掉；圈了主角（ring）就保證不切到它；怎麼裁都不行就是 null */
export function bestCrop(id: SoloFrameId, pts: number[][], iw: number, ih: number, ar: number, ring?: Ring, max = 1.35): { z: number; cx: number; cy: number } | null {
  let best: { z: number; cx: number; cy: number } | null = null, low = Infinity
  for (let z = 1; z <= max + 1e-9; z += .05) {
    if (z - 1 >= low) break
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) {
      const c = cropOf(iw, ih, ar, z, i / 24, j / 24), at = pts.map(([x, y]) => [(x * iw - c.x) / c.w, (y * ih - c.y) / c.h])
      // 路和滑梯可以延伸到畫面外
      if ((id === 'lead' ? at.slice(0, 1) : id === 'diag' ? [] : at).some(p => p.some(v => v < .04 || v > .96))) continue
      const r = ring && ringIn(ring, iw, ih, c)
      // 本來就碰到照片邊的那一側，貼著邊就好
      if (r && r.some((v, k) => k < 2 ? v < (ring![k] < .02 ? -1e-6 : .03) : v > (ring![k] > .98 ? 1 + 1e-6 : .97))) continue
      const off = frameOff(id, at, r), cost = z - 1 + off * .3
      if (off <= FRAME_OK * .95 && cost < low) { low = cost; best = { z, cx: c.cx, cy: c.cy } }
    }
  }
  return best
}
