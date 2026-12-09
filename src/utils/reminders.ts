/**
 * 旅途提醒：從行程算出要推播的時間點，交給伺服器（/api/push）到時間送出。
 * 時間用目的地的時區算（出發前在台灣訂好的提醒，到日本也會在當地時間響）。
 */
import type { Day, Event } from '../stores/types'
import { parseTime } from './time'

export type ReminderKind = 'morning' | 'leave' | 'evening'

export interface Reminder {
    id: string
    kind: ReminderKind
    /** UTC 毫秒 */
    at: number
    title: string
    body: string
    /** 點通知要打開的頁面 */
    url: string
    /** morning：伺服器送出前查天氣用 */
    lat?: number
    lng?: number
    date?: string
}

export interface ReminderPrefs {
    morning: boolean
    leave: boolean
    evening: boolean
    /** 出門前幾分鐘提醒 */
    leaveMinutes: number
}

export const DEFAULT_PREFS: ReminderPrefs = { morning: true, leave: true, evening: true, leaveMinutes: 15 }

const ZONES: Record<string, string> = {
    jp: 'Asia/Tokyo', kr: 'Asia/Seoul', th: 'Asia/Bangkok', vn: 'Asia/Ho_Chi_Minh', hk: 'Asia/Hong_Kong',
    sg: 'Asia/Singapore', my: 'Asia/Kuala_Lumpur', us: 'America/Los_Angeles', gb: 'Europe/London',
    fr: 'Europe/Paris', de: 'Europe/Berlin', it: 'Europe/Rome', es: 'Europe/Madrid', au: 'Australia/Sydney', tw: 'Asia/Taipei',
}

/** 目的地的時區；自訂目的地用裝置時區 */
export function destinationTimeZone(destinationId?: string): string {
    return (destinationId && ZONES[destinationId]) || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei'
}

/** 某時區的「YYYY-MM-DD HH:mm」是 UTC 幾點 */
export function zonedToUtc(isoDate: string, minutes: number, timeZone: string): number {
    const [y, m, d] = isoDate.split('-').map(Number)
    const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
    const offsetAt = (t: number) => {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
            timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
        }).formatToParts(new Date(t)).map(p => [p.type, p.value]))
        const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute)
        return asUtc - t
    }
    const first = guess - offsetAt(guess)
    return guess - offsetAt(first)
}

function addDays(iso: string, n: number): string {
    const [y, m, d] = iso.split('-').map(Number)
    const t = new Date(Date.UTC(y, m - 1, d + n))
    return t.toISOString().slice(0, 10)
}

/** 出發時間：有交通就用第一段的出發時間，否則用行程時間 */
function departMinutes(e: Event): number | null {
    const t = e.transports?.find(x => x.dep)?.dep || e.time
    if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null
    return parseTime(t)
}

/**
 * 算出整趟行程的提醒（只留還沒到的，最多 120 則）：
 * - morning 07:30：今天天氣（伺服器送出時查）與第一站
 * - leave：每站出發前 N 分鐘
 * - evening 21:30：記帳、今天最喜歡哪一站
 */
export function buildReminders(
    days: Day[], startDate: string, timeZone: string, prefs: ReminderPrefs, now = Date.now(),
): Reminder[] {
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return []
    const out: Reminder[] = []
    days.forEach((day, i) => {
        const date = addDays(startDate, i)
        const events = [...day.events].filter(e => e.time).sort((a, b) => a.time.localeCompare(b.time))
        const tag = `Day ${i + 1}`
        if (prefs.morning) {
            const first = events[0]
            const spot = events.find(e => e.lat && e.lng)
            out.push({
                id: `m-${date}`, kind: 'morning', at: zonedToUtc(date, 7 * 60 + 30, timeZone),
                title: `早安！${tag}`,
                body: first ? `第一站 ${first.time} ${first.title}，共 ${events.length} 站` : '今天沒有排行程，自由活動',
                url: '/today', ...(spot ? { lat: spot.lat, lng: spot.lng } : {}), date,
            })
        }
        if (prefs.leave) {
            events.forEach((e, k) => {
                const dep = departMinutes(e)
                if (dep === null || k === 0 && dep < 8 * 60 && !e.transports?.length) return
                const how = e.transports?.[0]
                const via = how?.line || how?.company || ''
                out.push({
                    id: `l-${date}-${k}`, kind: 'leave', at: zonedToUtc(date, Math.max(0, dep - prefs.leaveMinutes), timeZone),
                    title: `${prefs.leaveMinutes} 分鐘後出發`,
                    body: `下一站：${e.title}${via ? `（${via}${how?.dep ? ` ${how.dep}` : ''}）` : ''}`,
                    url: '/today',
                })
            })
        }
        if (prefs.evening) {
            out.push({
                id: `e-${date}`, kind: 'evening', at: zonedToUtc(date, 21 * 60 + 30, timeZone),
                title: '今天辛苦了',
                body: '記一下今天的花費，順便選出今天最喜歡的一站吧',
                url: '/today',
            })
        }
    })
    return out.filter(r => r.at > now).sort((a, b) => a.at - b.at).slice(0, 120)
}
