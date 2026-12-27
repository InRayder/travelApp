/**
 * 「今天」畫面的計算（純函式，方便測試）
 * - 用裝置當下時間判斷：還沒出發、旅途中第幾天、已經回國
 * - 找出「正在進行」與「下一站」，算出幾分鐘後要出門
 * - 今晚住哪、今天花了多少
 */
import { isRoughPoint } from './gmapsPoint'
import type { Currency, Day, Event, Expense, Transport } from '../stores/types'
import { parseTime } from './time'
import { expensesInCurrency } from './settlementUtil'
import { convertAmount } from './eventForm'

export type TripPhase =
    | { phase: 'empty' }
    | { phase: 'before'; daysUntil: number }
    | { phase: 'during'; dayIndex: number }
    | { phase: 'after'; daysSince: number }

const pad = (n: number) => String(n).padStart(2, '0')

/** 裝置本地日期 YYYY-MM-DD */
export function localIsoDate(now: Date): string {
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 行程第 index 天的日期 YYYY-MM-DD（不受時區影響） */
export function dayIsoDate(startDate: string, index: number): string {
    const [y, m, d] = startDate.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d + index)).toISOString().slice(0, 10)
}

const dayNumber = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Math.round(Date.UTC(y, m - 1, d) / 86400000)
}

export function tripPhase(startDate: string, dayCount: number, now: Date): TripPhase {
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || dayCount <= 0) return { phase: 'empty' }
    const diff = dayNumber(localIsoDate(now)) - dayNumber(startDate)
    if (diff < 0) return { phase: 'before', daysUntil: -diff }
    if (diff >= dayCount) return { phase: 'after', daysSince: diff - dayCount + 1 }
    return { phase: 'during', dayIndex: diff }
}

export const nowMinutes = (now: Date) => now.getHours() * 60 + now.getMinutes()

/** 這一站要幾點出門：有交通用第一段的出發時間，否則用活動開始時間 */
export function departureTime(e: Event): string {
    return e.transports?.find(t => t.dep)?.dep || e.time
}

/** 活動結束時間（分鐘）：有 endTime 用 endTime，否則到下一站開始，最後一站預設 1 小時 */
function endMinutes(events: Event[], i: number): number {
    const e = events[i]
    if (e.endTime) return parseTime(e.endTime)
    const next = events[i + 1]
    if (next) return parseTime(departureTime(next))
    return parseTime(e.time) + 60
}

export interface NowNext {
    current: Event | null
    next: Event | null
    /** 距離下一站出門還有幾分鐘（已經該出門時為 0 或負數） */
    leaveInMinutes: number | null
    /** 今天的行程都結束了 */
    finished: boolean
}

export function findNowNext(events: Event[], nowMin: number): NowNext {
    const list = [...events].filter(e => e.time).sort((a, b) => a.time.localeCompare(b.time))
    let current: Event | null = null
    let next: Event | null = null
    for (let i = 0; i < list.length; i++) {
        const start = parseTime(list[i].time)
        if (start <= nowMin && nowMin < endMinutes(list, i)) current = list[i]
        if (start > nowMin) { next = list[i]; break }
    }
    const leaveInMinutes = next ? parseTime(departureTime(next)) - nowMin : null
    return { current, next, leaveInMinutes, finished: list.length > 0 && !current && !next }
}

/** 今晚住哪：住宿期間涵蓋今天（入住日 ≤ 今天 < 退房日）的住宿 */
export function tonightStay(days: Day[], isoDate: string): Event | null {
    for (const day of days) {
        for (const e of day.events) {
            const s = e.stayInfo
            if (e.category === 'stay' && s?.startDate && s.endDate && s.startDate <= isoDate && isoDate < s.endDate) return e
        }
    }
    return null
}

/** 這天要退房的住宿 */
export function checkoutStay(days: Day[], isoDate: string): Event | null {
    return days.flatMap(d => d.events || []).find(e => e.category === 'stay' && e.stayInfo?.endDate === isoDate) || null
}

/** 今天的花費（換算成 base 幣別）；記帳的 date 是 `1/5` 這種格式 */
export function spendOn(expenses: Expense[], dateKey: string, base: string, currencies: Record<string, Currency>) {
    // 結算時的「A 轉帳給 B」不是花費
    const list = expenses.filter(e => e.date === dateKey && e.category !== 'settlement')
    const total = expensesInCurrency(list, base, currencies).reduce((s, e) => s + (Number(e.amount) || 0), 0)
    return { count: list.length, total: Math.round(total) }
}

const TRAVEL_MODE: Record<string, string> = { walk: 'walking', drive: 'driving', taxi: 'driving' }

/** 一鍵導航：開 Google Maps 路線，交通方式依這站的第一段交通 */
export function directionsUrl(e: Event): string {
    const dest = e.lat && e.lng && !isRoughPoint(e) ? `${e.lat},${e.lng}` : (e.location || e.title)
    const first: Transport | undefined = e.transports?.[0]
    const mode = (first && TRAVEL_MODE[first.type]) || 'transit'
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=${mode}`
}

/** 「15 分鐘後出門」「1 小時 20 分後出門」「該出門了」 */
export function leaveText(minutes: number | null): string {
    if (minutes === null) return ''
    if (minutes <= 0) return '該出門了'
    if (minutes < 60) return `${minutes} 分鐘後出門`
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m ? `${h} 小時 ${m} 分後出門` : `${h} 小時後出門`
}

/** 今天行程表上預估要花的錢（換算成 base 幣別；行程沒標幣別視為日圓） */
export function plannedSpend(events: Event[], base: string, currencies: Record<string, Currency>): number {
    return Math.round(events.reduce((s, e) => s + convertAmount(Number(e.cost) || 0, e.currency || 'JPY', base, currencies), 0))
}

export interface TomorrowSummary {
    first: Event | null
    count: number
    /** 明天要換住宿（明晚住的地方跟今晚不同） */
    newStay: Event | null
    /** 第一站在 9 點前（提醒早睡） */
    early: boolean
}

/** 明天預告：第一站、幾站、要不要換住宿 */
export function tomorrowSummary(days: Day[], index: number, startDate: string): TomorrowSummary | null {
    const d = days[index + 1]
    if (!d) return null
    const sorted = [...d.events].sort((a, b) => a.time.localeCompare(b.time))
    const first = sorted[0] || null
    const tonight = tonightStay(days, dayIsoDate(startDate, index))
    const tomorrowNight = tonightStay(days, dayIsoDate(startDate, index + 1))
    const newStay = tomorrowNight && tomorrowNight.title !== tonight?.title ? tomorrowNight : null
    const early = !!first && parseTime(first.time) < 9 * 60
    return { first, count: d.events.length, newStay, early }
}
