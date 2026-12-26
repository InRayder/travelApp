/** 氣象警報要看哪幾站，以及每個警報影響到誰。純函式 */
import { pointKey, type AlertResult, type AreaAlerts } from '../services/alerts'
import type { Day, Event } from '../stores/types'
import { isRoughPoint } from './gmapsPoint'
import { parseTime } from './time'
import { dayIsoDate, tonightStay } from './today'

export interface AlertStop {
    event: Event
    day: number
    /** 今晚住的地方：可能是別天建立的那一站 */
    night: boolean
}

const ended = (e: Event, nowMin: number) => !!e.time && (e.endTime && e.endTime > e.time ? parseTime(e.endTime) : parseTime(e.time) + 60) <= nowMin

/** 今天還沒走完的、明天的，加上今晚住的地方。nowMin 給 -1 就是整天都看 */
export function alertStops(days: Day[], startDate: string, today: number, nowMin: number): AlertStop[] {
    const out: AlertStop[] = []
    for (const day of [today, today + 1]) for (const event of days[day]?.events || []) {
        if (day !== today || !ended(event, nowMin)) out.push({ event, day, night: false })
    }
    const stay = today >= 0 && startDate ? tonightStay(days, dayIsoDate(startDate, today)) : null
    if (stay && !out.some(s => s.event === stay)) out.push({ event: stay, day: today, night: true })
    return out
}

export const hasPoint = (e: Event) => !!e.lat && !!e.lng && !isRoughPoint(e)

/** 可以移到備案的：航班、住宿和訂好的不動 */
export const canMove = (s: AlertStop) => !s.night && !!s.event.id && !['flight', 'stay', 'transport'].includes(s.event.category) && s.event.booking?.status !== 'booked'

export interface AlertGroup extends AreaAlerts { stops: AlertStop[] }

const stopsIn = (stops: AlertStop[], r: AlertResult, code: string) =>
    stops.filter(s => hasPoint(s.event) && r.places[pointKey({ lat: s.event.lat!, lng: s.event.lng! })]?.some(a => a.code === code))

/** 警報以上（和看不懂的新公告）一個市町村一組，嚴重的在前；注意報另外列一行 */
export function groupAlerts(stops: AlertStop[], r: AlertResult): { groups: AlertGroup[]; advisories: { name: string; areas: string[] }[] } {
    const groups: AlertGroup[] = [], adv = new Map<string, string[]>()
    for (const a of r.areas) {
        const mine = stopsIn(stops, r, a.code)
        if (!mine.length) continue
        const big = a.alerts.filter(x => x.level !== 2)
        if (big.length) groups.push({ ...a, alerts: big, stops: mine })
        for (const x of a.alerts) if (x.level === 2) {
            const names = adv.get(x.name) || []
            adv.set(x.name, [...names, a.name])
        }
    }
    const top = (g: AlertGroup) => Math.max(...g.alerts.map(x => x.level))
    groups.sort((x, y) => top(y) - top(x))
    return { groups, advisories: [...adv].map(([name, areas]) => ({ name, areas })) }
}

/** 把這幾站移到備案，回傳新的內容 */
export function moveToBackups(days: Day[], backups: Event[], stops: AlertStop[]): { days: Day[]; backups: Event[] } {
    const ids = new Set(stops.filter(canMove).map(s => s.event.id))
    const moved = days.flatMap(d => d.events.filter(e => ids.has(e.id)))
    return { days: days.map(d => ({ ...d, events: d.events.filter(e => !ids.has(e.id)) })), backups: [...backups, ...moved] }
}
