/** 集合：時間怎麼選、還有幾分鐘、大家的狀況。存取在 src/services/meet.ts */
import { hm } from './actual'

export interface Meet {
  id: string
  place: string
  /** 幾點集合（毫秒） */
  at: number
  /** 約的人那支手機的時區，通知和 LINE 照這個寫時間 */
  tz: string
  /** 誰約的、最後一個改的 */
  by: string
  /** 取消了 */
  off: boolean
  lat?: number
  lng?: number
}
export interface MeetReply { meet: string; s: 'here' | 'late'; min: number }

/** 過了集合時間多久就收起來 */
export const MEET_KEEP_MS = 60 * 60_000
export const LATE_CHOICES = [10, 20, 30]

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)

export function readMeet(d: Record<string, unknown> | undefined): Meet | null {
  if (!d || typeof d.id !== 'string' || typeof d.place !== 'string' || !num(d.at)) return null
  return {
    id: d.id, place: d.place.slice(0, 60), at: d.at as number, tz: String(d.tz || ''), by: String(d.by || ''), off: d.off === true,
    ...(num(d.lat) && num(d.lng) ? { lat: d.lat as number, lng: d.lng as number } : {}),
  }
}
export function readReply(d: Record<string, unknown> | undefined): MeetReply | null {
  return d && typeof d.meet === 'string' && (d.s === 'here' || d.s === 'late') ? { meet: d.meet, s: d.s, min: num(d.min) ? d.min as number : 0 } : null
}

export const isActive = (m: Meet | null, now: number): m is Meet => !!m && !m.off && now < m.at + MEET_KEEP_MS

/** 接下來的整點和半點，至少留 15 分鐘走過去 */
export function timeChoices(now: Date, n = 4): string[] {
  const half = 30 * 60_000, first = Math.ceil((+now + 15 * 60_000) / half) * half
  return Array.from({ length: n }, (_, i) => hm(new Date(first + i * half)))
}

/** 「16:00」變成時刻；今天已經過了就是明天 */
export function atOf(time: string, now: Date): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!m) return NaN
  const d = new Date(now)
  d.setHours(+m[1], +m[2], 0, 0)
  if (+d <= +now) d.setDate(d.getDate() + 1)
  return +d
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
/** 「16:00」「明天 09:00」 */
export function whenText(at: number, now: Date): string {
  const d = new Date(at), next = new Date(now)
  next.setDate(next.getDate() + 1)
  return `${sameDay(d, now) ? '' : sameDay(d, next) ? '明天 ' : `${d.getMonth() + 1}/${d.getDate()} `}${hm(d)}`
}

/** 圈圈裡的字：分鐘數，太久就寫幾小時 */
export function countdown(at: number, now: number): { big: string; small: string; past: boolean } {
  const min = Math.ceil((at - now) / 60_000)
  if (min <= 0) return min > -1 ? { big: '現在', small: '集合', past: true } : { big: String(-min), small: '分鐘前', past: true }
  return min < 100 ? { big: String(min), small: '分鐘後', past: false } : { big: String(Math.round(min / 60)), small: '小時後', past: false }
}

/** 導航過去：有位置用位置，沒有就用寫的地方找 */
export const meetUrl = (m: Pick<Meet, 'place' | 'lat' | 'lng'>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(m.lat != null && m.lng != null ? `${m.lat},${m.lng}` : m.place)}&travelmode=walking`
/** 傳到 LINE：沒收到通知的人也看得到 */
export const lineUrl = (m: Meet, now: Date) => `https://line.me/R/share?text=${encodeURIComponent(`${whenText(m.at, now)} 集合\n${m.place}`)}`
