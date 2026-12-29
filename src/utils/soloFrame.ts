/** 「昨天的旅人」小挑戰的算法：補拍底片的構圖、拼圖。純函式 */
import type { SoloFrameId } from '../data/soloClues'

/** 點的地方（0 到 1，大部分只點一下主角）離這種構圖該在的樣子多遠，0 是剛好 */
export function frameOff(id: SoloFrameId, pts: number[][]): number {
  const [[x, y], [x2, y2] = [x, y], [x3, y3] = [x, y]] = pts
  const mid = Math.hypot(x - .5, y - .5), dot = Math.min(...[1 / 3, 2 / 3].flatMap(a => [1 / 3, 2 / 3].map(b => Math.hypot(x - a, y - b))))
  switch (id) {
    case 'thirds': return dot
    case 'center': return mid
    case 'mirror': return Math.abs(x - .5)
    case 'lead': return Math.min(dot, mid)
    case 'diag': return Math.min(Math.abs(x - y), Math.abs(x + y - 1)) / Math.SQRT2
    case 'frame': return Math.max(0, mid - .12)
    case 'space': return Math.max(0, .2 - Math.max(Math.abs(x - .5), Math.abs(y - .5)))
    case 'layer': return Math.max(0, y - .6)
    // 三角形太扁就像一直線
    case 'tri': return Math.max(0, .06 - Math.abs((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / 2) * 3
    case 'spiral': return Math.min(...[SPIRAL, 1 - SPIRAL].flatMap(a => [SPIRAL, 1 - SPIRAL].map(b => Math.hypot(x - a, y - b))))
    case 'small': return Math.max(0, Math.abs(y2 - y) - .2)
    case 'low': return Math.max(0, .68 - y)
    // 看的那一邊至少要有六成
    case 'look': return Math.max(0, .6 - (x2 >= x ? 1 - x : x))
    case 'odd': return dot
  }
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
