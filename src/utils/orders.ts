/**
 * 匯入訂單的規則（純函式）：遮個資、讀行事曆檔、找行程裡已經有的、放進行程。
 * 讀檔案在 services/orderFile.ts，AI 整理在 services/orders.ts。
 */
import { guessPlace } from './placeCategory'
import { airportZone } from '../../shared/takeout.js'
import { destinationTimeZone, validTimeZone, zonedToUtc } from '../../shared/reminders.js'
import type { Booking, Day, Event } from '../stores/types'
import { cleanBooking } from './booking'
import { dayIsoDate } from './today'

export type OrderKind = 'flight' | 'stay' | 'other'

/** 一筆訂單。日期都是 YYYY-MM-DD、時間 HH:MM（當地時間），沒有就空字串 */
export interface OrderDraft {
    id: string
    kind: OrderKind
    /** 要不要放進行程 */
    keep: boolean
    /** 飯店、票券、餐廳名稱；航班不用 */
    title: string
    flightNo: string
    from: string
    to: string
    /** 起飛日、入住日、使用日 */
    date: string
    /** 起飛、入住、開始時間 */
    time: string
    /** 退房日（只有住宿） */
    endDate: string
    /** 抵達、退房、結束時間 */
    endTime: string
    place: string
    code: string
    freeCancelUntil: string
    note: string
    category: 'fun' | 'food' | 'transport'
    /** 補進行程裡哪一站；空字串是新增一站 */
    target: string
}

export const emptyOrder = (kind: OrderKind, date = ''): OrderDraft => ({
    id: crypto.randomUUID(), kind, keep: true, title: '', flightNo: '', from: '', to: '', date, time: '', endDate: '', endTime: '',
    place: '', code: '', freeCancelUntil: '', note: '', category: 'fun', target: '',
})

const DATE = /^\d{4}-\d{2}-\d{2}$/

// ---------- 送給 AI 前遮掉個資 ----------

const luhn = (digits: string) => [...digits].reverse().reduce((sum, c, i) => {
    const n = Number(c) * (i % 2 ? 2 : 1)
    return sum + (n > 9 ? n - 9 : n)
}, 0) % 10 === 0

const PASSPORT = /passport|護照|护照|旅券|パスポート/i
const ORDER_NO = /訂單|訂房|預訂|訂位|確認|票號|booking|reservation|confirmation|itinerary|order|ticket|予約|電話|tel|phone/i

/** 遮掉護照號碼、信用卡號、身分證字號、生日和 email。訂位代號、票號要留著給行程用 */
export function maskPrivate(text: string): { text: string; count: number } {
    let count = 0
    const hide = (label: string) => { count++; return `[${label}]` }
    let out = text
        .replace(/(?<!\d)\d(?:[ -]?\d){13,18}(?!\d)/g, m => /^[3-6]/.test(m) && luhn(m.replace(/\D/g, '')) ? hide('卡號') : m)
        .replace(/(?<![A-Za-z0-9])[A-Z][1289]\d{8}(?!\d)/g, () => hide('證號'))
        .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, () => hide('email'))
        .replace(/((?:出生|生日|birth|生年月日)[^\n\d]{0,20})(\d{4}\s?[-/.年]\s?\d{1,2}\s?[-/.月]\s?\d{1,2}|\d{1,2}[ /-](?:\d{1,2}|[A-Za-z]{3})[ /-]\d{4})/gi, (_, a) => a + hide('生日'))
        .replace(/((?:passport|護照|护照|旅券|パスポート)[^\n\d]{0,20}?)([A-Z]{0,2}\d{6,9})(?!\d)/gi, (_, a) => a + hide('護照號碼'))
    // 表格裡標題和號碼會分開：文件有提到護照時，前面沒寫是訂單號碼的 8、9 碼數字也遮掉
    if (PASSPORT.test(text)) {
        out = out.replace(/(?<![A-Za-z0-9-])[A-Z]{0,2}\d{8,9}(?![\d-])/g, (m, at: number, all: string) => ORDER_NO.test(all.slice(Math.max(0, at - 24), at)) ? m : hide('護照號碼'))
    }
    return { text: out, count }
}

// ---------- 行事曆檔（.ics） ----------

interface IcsProp { params: Record<string, string>; value: string }
const unescapeIcs = (s: string) => s.replace(/\\([nN\\,;])/g, (_, c: string) => c === 'n' || c === 'N' ? '\n' : c)

function icsEvents(ics: string): Record<string, IcsProp>[] {
    const out: Record<string, IcsProp>[] = []
    let now: Record<string, IcsProp> | null = null, inner = 0
    for (const line of ics.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')) {
        const m = /^([\w-]+)((?:;[\w-]+=(?:"[^"]*"|[^;:"]*))*):(.*)$/.exec(line)
        if (!m) continue
        const name = m[1].toUpperCase(), value = m[3]
        if (name === 'BEGIN') {
            if (value.trim().toUpperCase() === 'VEVENT') { now = {}; inner = 0 } else if (now) inner++
        } else if (name === 'END') {
            if (now && value.trim().toUpperCase() === 'VEVENT') { out.push(now); now = null } else if (now) inner--
        } else if (now && !inner && !now[name]) {
            const params = Object.fromEntries([...m[2].matchAll(/;([\w-]+)=("[^"]*"|[^;:"]*)/g)].map(p => [p[1].toUpperCase(), p[2].replace(/"/g, '')]))
            now[name] = { params, value }
        }
    }
    return out
}

/** 行事曆的時間換成某個時區的日期、時間。沒寫時區的就是當地時間，照抄 */
function icsWhen(p: IcsProp | undefined, zone: string): { date: string; time: string } | null {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z?))?$/.exec(p?.value.trim() || '')
    if (!m) return null
    const date = `${m[1]}-${m[2]}-${m[3]}`
    if (m[4] === undefined) return { date, time: '' }
    const from = m[6] ? 'UTC' : validTimeZone(p!.params.TZID) ? p!.params.TZID : ''
    if (!from) return { date, time: `${m[4]}:${m[5]}` }
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date(zonedToUtc(date, Number(m[4]) * 60 + Number(m[5]), from))).map(x => [x.type, x.value]))
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

const CODE = /(?:訂位代號|訂位代碼|確認碼|預訂編號|訂房編號|訂單編號|予約番号|PNR|(?:confirmation|booking|reservation)(?: (?:code|number|no\.?|reference|id))?)\s*[:：#]?\s*([A-Z0-9][A-Z0-9-]{4,19})(?![a-z])/i
const FLIGHT_NO = /(?:^|[^A-Z0-9])((?:[A-Z]{2}|[A-Z]\d|\d[A-Z]) ?\d{1,4})(?![A-Z0-9:])/
const AIRPORTS = /(?:^|[^A-Z])([A-Z]{3})\)?\s*(?:→|➜|->|–|—|-|~|\/|to|至|到)\s*[^A-Z\n]{0,12}\(?([A-Z]{3})(?![A-Z])/

/** 讀航空公司、訂房網站給的行事曆檔。不用 AI */
export function ordersFromIcs(ics: string, destinationId: string): OrderDraft[] {
    const tz = destinationTimeZone(destinationId, 'Asia/Taipei')
    const out: OrderDraft[] = []
    for (const e of icsEvents(ics)) {
        const text = (k: string) => unescapeIcs(e[k]?.value || '').trim()
        const title = text('SUMMARY').slice(0, 80), about = `${title}\n${text('DESCRIPTION')}`
        if (text('STATUS').toUpperCase() === 'CANCELLED') continue
        const code = CODE.exec(about)?.[1] || ''
        const no = FLIGHT_NO.exec(about)?.[1], airports = AIRPORTS.exec(about)
        const base = { code: /\d|^[A-Z]{5,8}$/.test(code) ? code.toUpperCase() : '', place: text('LOCATION').slice(0, 120) }
        if (no && (airports || /航班|班機|flight|フライト/i.test(about))) {
            const start = icsWhen(e.DTSTART, airportZone(airports?.[1], tz)), end = icsWhen(e.DTEND, airportZone(airports?.[2], tz))
            if (start?.time) {
                out.push({ ...emptyOrder('flight', start.date), ...base, place: '', time: start.time, endTime: end?.time || '', flightNo: no.replace(' ', ''), from: airports?.[1] || '', to: airports?.[2] || '' })
                continue
            }
        }
        const start = icsWhen(e.DTSTART, tz), end = icsWhen(e.DTEND, tz)
        if (!start || !title) continue
        // 訂房網站的行事曆檔是整天的事件，從入住日到退房日
        if (end && end.date > start.date && (!start.time || /飯店|酒店|旅館|旅店|民宿|住宿|入住|hotel|hostel|\binn\b|check.?in|airbnb|ホテル/i.test(about))) {
            out.push({ ...emptyOrder('stay', start.date), ...base, title, time: start.time, endDate: end.date, endTime: end.time })
        } else {
            out.push({ ...emptyOrder('other', start.date), ...base, category: guessPlace(title).kind === 'food' ? 'food' : 'fun', title, time: start.time, endTime: end && end.date === start.date ? end.time : '' })
        }
    }
    return out.slice(0, 200)
}

// ---------- 跟行程比對 ----------

export interface TripDays { days: Day[]; startDate: string; /** 還在建立行程，先不管日期在不在行程裡 */ anyDate?: boolean }

/** 這個日期是行程的第幾天；不在行程裡回傳 -1 */
export function dayIndexOf(trip: TripDays, date: string): number {
    if (!DATE.test(date) || !DATE.test(trip.startDate)) return -1
    const n = Math.round((Date.parse(date) - Date.parse(trip.startDate)) / 86400000)
    return n >= 0 && n < trip.days.length ? n : -1
}

/** 不能放進行程的原因；可以放回傳空字串 */
export function orderProblem(o: OrderDraft, trip: TripDays): string {
    if (o.kind === 'flight' ? !o.flightNo && !(o.from && o.to) : !o.title.trim()) return o.kind === 'flight' ? '要填航班編號，或從哪裡到哪裡' : '要填名稱'
    if (!DATE.test(o.date)) return '要填日期'
    if (!trip.anyDate && dayIndexOf(trip, o.date) < 0) return '日期不在這趟行程裡'
    if (o.kind === 'stay' && !(DATE.test(o.endDate) && o.endDate > o.date)) return '退房日要在入住日之後'
    if (o.kind === 'flight' && !o.time) return '要填起飛時間'
    return ''
}

const flightKey = (s?: string) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([A-Z0-9]{2})0+(?=\d)/, '$1')
const nameKey = (s: string) => s.toLowerCase().normalize('NFKC').replace(/[（(【[].*?[)）\]】]/g, '').replace(/[^\p{L}\p{N}]/gu, '')
export function sameName(a: string, b: string): boolean {
    const [x, y] = [nameKey(a), nameKey(b)].sort((p, q) => p.length - q.length)
    return x.length >= 2 && y.includes(x)
}
const LEAVING = /退房|check.?out|チェックアウト/i

export interface OrderMatch { event: Event; /** 確定是同一筆；false 是同一天的另一個住宿，讓使用者自己選 */ sure: boolean }

/** 行程裡可能是同一筆的站：班號加日期、住宿看入住日、其他看同一天同名 */
export function findMatch(o: OrderDraft, trip: TripDays): OrderMatch | null {
    const events = (trip.days[dayIndexOf(trip, o.date)]?.events || []).filter(e => e.id)
    if (o.kind === 'flight') {
        const legs = events.flatMap(e => (e.transports || []).filter(t => t.type === 'flight').map(t => ({ e, t })))
        const hit = o.flightNo && legs.find(({ t }) => flightKey(t.flightNo) === flightKey(o.flightNo))
            || legs.find(({ t }) => (!t.flightNo || !o.flightNo) && !!o.from && t.depAirport === o.from && t.arrAirport === o.to)
        return hit ? { event: hit.e, sure: true } : null
    }
    if (o.kind === 'stay') {
        const stays = events.filter(e => e.category === 'stay' && !LEAVING.test(e.title))
        const same = stays.find(e => sameName(e.title, o.title))
        return same ? { event: same, sure: true } : stays[0] ? { event: stays[0], sure: false } : null
    }
    const same = events.find(e => sameName(e.title, o.title))
    return same ? { event: same, sure: true } : null
}

/** 剛讀進來時的預設：確定是同一筆就補進去；日期不在行程裡的先不勾 */
export function settleOrder(o: OrderDraft, trip: TripDays): OrderDraft {
    const m = findMatch(o, trip)
    return { ...o, target: m?.sure ? m.event.id! : '', keep: !orderProblem(o, trip) }
}

// ---------- 放進行程 ----------

function bookingOf(o: OrderDraft, old?: Booking): Booking {
    return cleanBooking({ ...old, status: 'booked', code: old?.code || o.code, freeCancelUntil: old?.freeCancelUntil || o.freeCancelUntil, note: old?.note || o.note })!
}

const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

export function flightLeg(o: OrderDraft) {
    return { type: 'flight' as const, ...(o.flightNo ? { flightNo: o.flightNo } : {}), ...(o.from ? { depAirport: o.from } : {}), ...(o.to ? { arrAirport: o.to } : {}), dep: o.time, ...(o.endTime ? { arr: o.endTime } : {}) }
}

function newEvent(o: OrderDraft, dayIndex: number, dayCount: number): Event {
    const base = { id: crypto.randomUUID(), cost: 0, booking: bookingOf(o) }
    if (o.kind === 'flight') {
        const out = dayIndex === 0, back = !out && dayIndex === dayCount - 1
        const airport = (code: string) => code ? `${code} 機場` : '機場'
        return {
            ...base, category: 'flight', location: airport(out ? o.to : o.from), time: o.time,
            title: out ? `抵達 ${o.to || '目的地'}` : back ? `搭機返程（${o.to || '回程'}）` : `搭機 ${[o.from, o.to].filter(Boolean).join(' → ') || o.flightNo}`,
            ...(o.endTime > o.time ? { endTime: o.endTime } : {}), transports: [flightLeg(o)],
        }
    }
    const place = { title: o.title.trim(), location: o.place.trim() || o.title.trim() }
    if (o.kind === 'stay') {
        return { ...base, ...place, category: 'stay', time: o.time || '15:00', stayInfo: { startDate: o.date, endDate: o.endDate, checkIn: o.time || '15:00', checkOut: o.endTime || '11:00' } }
    }
    return { ...base, ...place, category: o.category, time: o.time || '09:00', ...(o.time && o.endTime > o.time ? { endTime: o.endTime } : {}) }
}

/** 只補空白的欄位，使用者填過的都不動；唯一會改的是「待訂」變「已訂」 */
export function fillEvent(e: Event, o: OrderDraft): Event {
    const next: Event = { ...e, booking: bookingOf(o, e.booking) }
    if (o.kind === 'flight') {
        const leg = flightLeg(o)
        next.transports = (e.transports || []).map(t => {
            if (t.type !== 'flight') return t
            const mine = o.flightNo && t.flightNo ? flightKey(t.flightNo) === flightKey(o.flightNo) : t.depAirport === o.from && t.arrAirport === o.to
            return mine ? { ...leg, ...Object.fromEntries(Object.entries(t).filter(([, v]) => v !== '' && v != null)), type: 'flight' as const } : t
        })
        return next
    }
    if (!e.location && o.place) next.location = o.place
    if (o.kind === 'stay') {
        const s = e.stayInfo
        next.stayInfo = { ...s, startDate: s?.startDate || o.date, endDate: s?.endDate || o.endDate, checkIn: s?.checkIn || o.time || '15:00', checkOut: s?.checkOut || o.endTime || '11:00' }
    } else {
        if (!e.time && o.time) next.time = o.time
        if (!e.endTime && o.endTime && next.time && minutesOf(o.endTime) > minutesOf(next.time)) next.endTime = o.endTime
    }
    return next
}

/** 把勾選的放進行程，回傳新的每一天；沒勾、有問題的跳過 */
export function applyOrders(orders: OrderDraft[], trip: TripDays): { days: Day[]; added: number; filled: number } {
    const days = trip.days.map(d => ({ ...d, events: [...d.events] }))
    let added = 0, filled = 0
    for (const o of orders) {
        if (!o.keep || orderProblem(o, trip)) continue
        const i = dayIndexOf(trip, o.date), events = days[i].events
        const at = o.target ? events.findIndex(e => e.id === o.target) : -1
        if (at >= 0) {
            events[at] = fillEvent(events[at], o)
            filled++
        } else {
            events.push(newEvent(o, i, days.length))
            added++
        }
    }
    return { days, added, filled }
}

/** 「1/4 到 1/8」 */
export function tripRange(trip: TripDays): string {
    if (!DATE.test(trip.startDate) || !trip.days.length) return ''
    const md = (iso: string) => iso.slice(5).split('-').map(Number).join('/')
    return `${md(trip.startDate)} 到 ${md(dayIsoDate(trip.startDate, trip.days.length - 1))}`
}
