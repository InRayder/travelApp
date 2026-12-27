/** 阿琵抽籤：先幫忙選要抽什麼、排在幾點、附近有哪些 */
import { distanceKm } from '../services/tripCheck'
import type { Lot, LotKind } from '../../shared/lots'

/** 走得到：直線 1 公里內，大約 15 到 20 分鐘 */
export const NEAR_KM = 1

export const mealName = (now: Date) => now.getHours() < 10 ? '早餐' : now.getHours() < 14 ? '午餐' : '晚餐'

/** 排在幾點：吃飯先等到用餐時間，其他半小時後；都是整 10 分 */
export function lotTime(kind: LotKind, now: Date): string {
  const min = now.getHours() * 60 + now.getMinutes(), soon = Math.ceil((min + 30) / 10) * 10
  const at = kind !== 'meal' ? soon : min >= 600 && min < 720 ? Math.max(soon, 720) : min >= 840 ? Math.max(soon, 1110) : soon
  const t = Math.min(at, 23 * 60 + 50)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** 附近的；lost 是不知道位置、沒放進去的 */
export function nearLots(lots: Lot[], from: { lat: number; lng: number }): { near: Lot[]; lost: number } {
  const known = lots.filter(l => l.lat != null)
  return { near: known.filter(l => distanceKm(from, l)! <= NEAR_KM), lost: lots.length - known.length }
}
