export interface Box { x: number; y: number; w: number; h: number }

const GAP = 14, EDGE = 12
const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/** 說明卡放哪：依序試主角的下、上、右、左，選第一個放得下又不蓋住圈起來的地方；
 * 都不行就貼著畫面上緣或下緣，還是要避開其他圈起來的導覽按鈕。
 * head：卡片高度裡最上面是阿琵、幾乎透明的部分，蓋到比較沒關係 */
export function placeCard(boxes: Box[], card: { w: number; h: number; head?: number }, view: { w: number; h: number }): { x: number; y: number } {
  const maxX = view.w - card.w - EDGE, maxY = view.h - card.h - EDGE
  const b = boxes[0]
  if (!b) return { x: (view.w - card.w) / 2, y: (view.h - card.h) / 2 }
  const cx = clamp(b.x + b.w / 2 - card.w / 2, EDGE, maxX), cy = clamp(b.y + b.h / 2 - card.h / 2, EDGE, maxY)
  const spots = [{ x: cx, y: b.y + b.h + GAP }, { x: cx, y: b.y - card.h - GAP }, { x: b.x + b.w + GAP, y: cy }, { x: b.x - card.w - GAP, y: cy }]
  const ok = spots.find(s => s.x >= EDGE && s.x <= maxX && s.y >= EDGE && s.y <= maxY && !boxes.some(o => hit(o, { ...s, ...card })))
  if (ok) return ok
  const under = boxes.slice(1).filter(o => hit(o, { x: cx, y: maxY, ...card })).map(o => o.y - card.h - GAP)
  const low = Math.max(EDGE, Math.min(maxY, ...under))
  // 上緣和下緣，選蓋到主角比較少的
  const cover = (y: number) => Math.max(0, Math.min(y + card.h, b.y + b.h) - Math.max(y + (card.head || 0), b.y))
  return { x: cx, y: cover(low) <= cover(EDGE) ? low : EDGE }
}
