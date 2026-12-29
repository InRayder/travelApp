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
/** 幫忙裁：pts 是點在整張照片的哪裡（0 到 1）。找放大最少、又對得準的裁法；裁越少越好，不然屋頂、燈光會被切掉；怎麼裁都不行就是 null */
export function bestCrop(id: SoloFrameId, pts: number[][], iw: number, ih: number, ar: number, max = 1.35): { z: number; cx: number; cy: number } | null {
  let best: { z: number; cx: number; cy: number } | null = null, low = Infinity
  for (let z = 1; z <= max + 1e-9; z += .05) {
    if (z - 1 >= low) break
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) {
      const c = cropOf(iw, ih, ar, z, i / 24, j / 24), at = pts.map(([x, y]) => [(x * iw - c.x) / c.w, (y * ih - c.y) / c.h])
      if (at.some(p => p.some(v => v < .04 || v > .96))) continue
      const off = frameOff(id, at), cost = z - 1 + off * .3
      if (off <= FRAME_OK * .95 && cost < low) { low = cost; best = { z, cx: c.cx, cy: c.cy } }
    }
  }
  return best
}
