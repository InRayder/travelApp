/**
 * 複製行程：把走過的一趟變成新的一趟，日期跟著新的出發日往後排。
 * 一欄一欄挑，不整份搬：旅伴、花費、日記、「到了」、確認碼、票券照片、末班車、當天的亮點都不帶。
 */
import type { ChecklistCategory, Currency, Day, Destination, Event, Guide, Transport, TransportPass } from '../stores/types'
import { daysBetween } from './booking'
import { dayIsoDate } from './today'

export interface CopySource {
    title: string; startDate: string; days: Day[]; backups: Event[]; passes: TransportPass[]
    guides: Record<string, Guide>; checklists: ChecklistCategory[]; currency: string; currencies?: Record<string, Currency>; destination?: Destination
}
export interface TripCopy {
    startDate: string; days: Event[][]; backups: Event[]; passes: TransportPass[]
    guides: Record<string, Guide>; checklists: ChecklistCategory[]; currency: string; currencies?: Record<string, Currency>; destination?: Destination
}

const EVENT_KEYS = ['title', 'location', 'lat', 'lng', 'mapUrl', 'mapName', 'local', 'category', 'time', 'endTime', 'duration', 'cost', 'currency', 'notes', 'link', 'bookingLink', 'ticketLink', 'kind', 'dish'] as const
const LEG_KEYS = ['type', 'dep', 'arr', 'cost', 'direction', 'note', 'line', 'trainNumber', 'platform', 'flightNo', 'depAirport', 'arrAirport', 'company', 'schedules', 'passId', 'fare', 'fareAi', 'duration', 'distanceKm'] as const
function pick<T extends object, K extends keyof T>(o: T, keys: readonly K[]) {
    const out = {} as Pick<T, K>
    for (const k of keys) if (o[k] !== undefined) out[k] = o[k]
    return out
}
const RECHECK = '要重查時刻'
/** 有固定班次的，換了日期時刻可能不一樣 */
function copyLeg(t: Transport): Transport {
    const leg = pick(t, LEG_KEYS) as Transport
    if ((t.trainNumber || t.flightNo || t.schedules?.length || t.type === 'flight' || t.type === 'ferry') && !leg.note?.startsWith(RECHECK)) leg.note = leg.note ? `${RECHECK}。${leg.note}` : RECHECK
    return leg
}
const ISO = /^\d{4}-\d{2}-\d{2}$/
function copyEvent(e: Event, move: number, newStart: string, guides: boolean): Event {
    const out = { ...pick(e, EVENT_KEYS), id: crypto.randomUUID() } as Event
    const shift = (d: string) => ISO.test(d) ? dayIsoDate(d, move) : d
    if (e.transports) out.transports = e.transports.map(copyLeg)
    if (e.stayInfo) out.stayInfo = { ...e.stayInfo, startDate: shift(e.stayInfo.startDate), endDate: shift(e.stayInfo.endDate) }
    // 訂過的這次也要訂，先標成待訂；確認碼、期限是上次的
    if (e.booking) out.booking = { status: 'todo' }
    const deals = e.discounts?.filter(d => !d.until || d.until >= newStart)
    if (deals?.length) out.discounts = deals
    if (guides && e.linkedGuide) out.linkedGuide = e.linkedGuide
    return out
}

export function copyTrip(src: CopySource, o: { startDate: string; guides: boolean; lists: boolean }): TripCopy {
    const move = ISO.test(src.startDate) ? daysBetween(src.startDate, o.startDate) : 0
    const ev = (e: Event) => copyEvent(e, move, o.startDate, o.guides)
    const copy: TripCopy = {
        startDate: o.startDate, days: src.days.map(d => d.events.map(ev)), backups: src.backups.map(ev),
        passes: src.passes.map(p => ({ ...p, imageUrl: '' })),
        guides: o.guides ? Object.fromEntries(Object.entries(src.guides).map(([k, { done: _d, ...g }]) => [k, { ...g, status: g.status === 'visited' ? 'planned' : g.status }])) : {},
        checklists: o.lists ? src.checklists.map(c => ({ id: c.id, name: c.name, items: c.items.map(({ owner: _o, ...i }) => ({ ...i, id: crypto.randomUUID(), checked: false })) })) : [],
        currency: src.currency, currencies: src.currencies, destination: src.destination,
    }
    // 和原本那趟不能共用同一個物件，不然改一邊兩邊都變
    return JSON.parse(JSON.stringify(copy))
}

/** 朋友的行程：一個月後，星期跟他那趟一樣的那天 */
export function sameWeekday(startDate: string, today: string): string {
    const at = dayIsoDate(today, 30), week = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay()
    return ISO.test(startDate) ? dayIsoDate(at, (week(startDate) - week(at) + 7) % 7) : at
}

/** 預設的出發日：今天和原本那趟之後，下一次同月同日；沒有日期就是 30 天後 */
export function nextStart(startDate: string, today: string): string {
    if (!ISO.test(startDate)) return dayIsoDate(today, 30)
    let year = Number(today.slice(0, 4)), next = ''
    // 2/29 在平年會變成 3/1
    do next = dayIsoDate(`${year++}${startDate.slice(4)}`, 0); while (next <= today || next <= startDate)
    return next
}
