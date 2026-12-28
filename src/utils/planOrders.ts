/** 建立行程時匯入的訂單：推出日期、航班時間和住宿，建好後把訂單放進去。純函式 */
import { mergeParsed, type Booked, type BookedFlight } from '../services/bookings'
import type { Day, Event } from '../stores/types'
import { airportZone } from '../../shared/takeout.js'
import { flightLeg } from '../../shared/flightStop.js'
import { applyOrders, dayIndexOf, fillEvent, findMatch, orderProblem, sameName, type OrderDraft } from './orders'
import { MAX_PLAN_DAYS } from './stepPlan'
import { parseTime } from './time'

/** 常飛的機場在哪個城市（名字和 data/cities.ts 一樣） */
const AIRPORT_CITY: Record<string, [string, string]> = {
    FUK: ['福岡', 'jp'], KKJ: ['北九州', 'jp'], KIX: ['大阪', 'jp'], ITM: ['大阪', 'jp'], UKB: ['神戶', 'jp'], NRT: ['東京', 'jp'], HND: ['東京', 'jp'],
    NGO: ['名古屋', 'jp'], CTS: ['札幌', 'jp'], HKD: ['函館', 'jp'], AKJ: ['旭川', 'jp'], SDJ: ['仙台', 'jp'], AOJ: ['青森', 'jp'], KMQ: ['金澤', 'jp'], TOY: ['富山', 'jp'],
    HIJ: ['廣島', 'jp'], OKJ: ['岡山', 'jp'], TAK: ['高松', 'jp'], MYJ: ['松山', 'jp'], KMJ: ['熊本', 'jp'], KOJ: ['鹿兒島', 'jp'], NGS: ['長崎', 'jp'], OKA: ['那霸', 'jp'], ISG: ['石垣', 'jp'],
    ICN: ['首爾', 'kr'], GMP: ['首爾', 'kr'], PUS: ['釜山', 'kr'], CJU: ['濟州', 'kr'], TAE: ['大邱', 'kr'], HKG: ['香港', 'hk'],
    BKK: ['曼谷', 'th'], DMK: ['曼谷', 'th'], CNX: ['清邁', 'th'], HKT: ['普吉', 'th'], SIN: ['新加坡', 'sg'], KUL: ['吉隆坡', 'my'], PEN: ['檳城', 'my'],
    HAN: ['河內', 'vn'], SGN: ['胡志明市', 'vn'], DAD: ['峴港', 'vn'],
}

const toTaiwan = (o: OrderDraft) => airportZone(o.to, '') !== ''
const fromTaiwan = (o: OrderDraft) => airportZone(o.from, '') !== ''
const dayGap = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

export interface OrderTrip {
    startDate?: string
    days?: number
    /** 抵達、起飛是當天第幾分鐘 */
    arr?: number
    dep?: number
    hotel?: string
    city?: { name: string; country: string }
}

const byTime = (a: OrderDraft, b: OrderDraft) => (a.date + a.time).localeCompare(b.date + b.time)

/** 去程、回程各有哪幾段（轉機會有兩段以上）。飛回台灣的算回程 */
function legsOf(orders: OrderDraft[]): { out: OrderDraft[]; back: OrderDraft[] } {
    const flights = orders.filter(o => o.kind === 'flight' && o.date).sort(byTime)
    const first = flights[0], last = flights[flights.length - 1]
    if (!first) return { out: [], back: [] }
    // 從台灣出發、最後一段沒有飛回來：回程還沒訂，那段是中途的
    const backDate = toTaiwan(last) || (last.date !== first.date && (!last.to || !fromTaiwan(first))) ? last.date : ''
    // 當天來回：飛回台灣的那段才是回程
    const isBack = (o: OrderDraft) => o.date === backDate && (first.date !== backDate || !fromTaiwan(first) || o !== first)
    return { out: flights.filter(o => o.date === first.date && !isBack(o)), back: flights.filter(isBack) }
}

/** 從訂單看出這趟的日期、抵達起飛時間、住宿和城市。now 是目前填的：只有票券、回程還沒訂時，天數只會變多不會變少 */
export function tripFromOrders(orders: OrderDraft[], now: { startDate: string; days: number }): OrderTrip {
    const { out, back } = legsOf(orders)
    const stays = orders.filter(o => o.kind === 'stay' && o.date).sort(byTime)
    const landing = out[out.length - 1], home = back[0], backDate = home?.date

    const startDate = [landing?.date || stays[0]?.date, ...orders.map(o => o.date)].filter(Boolean).sort()[0]
    if (!landing && !home && !stays.length && orders.every(o => dayGap(now.startDate, o.date) >= 0 && dayGap(now.startDate, o.date) < now.days)) return {}
    const end = backDate || orders.flatMap(o => [o.date, o.endDate]).filter(Boolean).sort().pop()
    const to = landing && AIRPORT_CITY[landing.to]
    // 半夜才到（抵達時間比起飛早）：第一天不排行程
    const arrival = landing && (landing.endTime && landing.endTime < landing.time ? '23:59' : landing.endTime || landing.time)
    return {
        ...(startDate ? { startDate } : {}),
        ...(startDate && end && end > startDate ? { days: Math.min(MAX_PLAN_DAYS, Math.max(dayGap(startDate, end) + 1, backDate || stays.length ? 1 : now.days)) } : {}),
        ...(arrival ? { arr: parseTime(arrival) } : {}),
        ...(home?.time ? { dep: parseTime(home.time) } : {}),
        ...(stays[0]?.title ? { hotel: stays[0].title } : {}),
        ...(to ? { city: { name: to[0], country: to[1] } } : {}),
    }
}

/** 同一份訂單匯入兩次不要變兩筆；後來的蓋掉前面的 */
export function mergeOrders(old: OrderDraft[], more: OrderDraft[]): OrderDraft[] {
    const key = (o: OrderDraft) => [o.kind, o.date, o.flightNo || `${o.from}${o.to}` || o.title].join('|')
    return [...new Map([...old, ...more].map(o => [key(o), o])).values()].sort(byTime)
}

/** 帶進「AI 幫我排一趟」的固定點；轉機的合成一段，中途的航班列在「其他」 */
export function ordersToBooked(orders: OrderDraft[], b: Booked): Booked {
    const { out, back } = legsOf(orders), kept = new Set([...out, ...back])
    const join = (legs: OrderDraft[]): BookedFlight | null => legs.length ? {
        flightNo: legs.map(o => o.flightNo).filter(Boolean).join('、'), from: legs[0].from, to: legs[legs.length - 1].to,
        date: legs[0].date, dep: legs[0].time, arr: legs[legs.length - 1].endTime,
    } : null
    const line = (o: OrderDraft) => `${o.date.slice(5).split('-').map(Number).join('/')} ${o.time} ${o.kind === 'flight' ? `${o.flightNo} ${o.from}→${o.to}` : o.title}`.replace(/ {2,}/g, ' ')
    const lines = b.other.split('\n').map(x => x.trim()).filter(Boolean)
    const more = orders.filter(o => o.kind === 'other' || (o.kind === 'flight' && !kept.has(o))).map(line).filter(x => !lines.includes(x))
    const next = mergeParsed(b, {
        flights: [], other: more.join('\n'),
        stays: orders.filter(o => o.kind === 'stay').map(o => ({
            name: o.title.trim(), checkIn: o.date, checkOut: o.endDate, ...(o.place ? { address: o.place } : {}),
            ...(o.time ? { checkInTime: o.time } : {}), ...(o.endTime ? { checkOutTime: o.endTime } : {}),
        })),
    })
    return { ...next, outbound: join(out) || b.outbound, inbound: join(back) || b.inbound }
}

/** 規劃時只知道時間的航班：沒有班號，也只有一端 */
const isPlaceholder = (e: Event) => e.category === 'flight' && !e.booking && (e.transports || []).every(t => t.type === 'flight' && !t.flightNo && !(t.depAirport && t.arrAirport))

/** 轉機時合成一段給 AI 的，拆回原本的每一段 */
function splitLegs(e: Event, orders: OrderDraft[]): Event {
    const joined = e.category === 'flight' && e.transports?.length === 1 ? e.transports[0].flightNo?.split('、') || [] : []
    const legs = joined.length > 1 ? joined.map(no => orders.find(o => o.kind === 'flight' && o.flightNo === no)) : []
    return legs.length && legs.every(o => !!o) ? { ...e, transports: legs.map(o => flightLeg(o!)) } : e
}

/**
 * 把訂單放進剛排好的行程。訂好的都要在：同名的補進去，沒有的就新增。
 * byAi：AI 排的行程已經照訂單排過，只補確認碼；對不到的不新增（可能換了說法，或使用者自己拿掉了），留給使用者決定。
 * left 是沒有放進去的。
 */
export function placeOrders(trip: { days: Day[]; backups: Event[]; startDate: string }, orders: OrderDraft[], byAi = false): { days: Day[]; backups: Event[]; left: OrderDraft[] } {
    let days = trip.days.map(d => ({ ...d, events: d.events.map(e => splitLegs(e, orders)) })), backups = [...trip.backups]
    const left: OrderDraft[] = []
    for (const o of orders) {
        const now = { days, startDate: trip.startDate }
        if (orderProblem(o, now)) { left.push(o); continue }
        const i = dayIndexOf(now, o.date)
        if (o.kind === 'other') {
            // 規劃時換過天的，跟著使用者排的那天
            const at = days.map(d => d.events.findIndex(e => sameName(e.title, o.title))), day = at.findIndex(x => x >= 0)
            if (day >= 0) {
                const e = days[day].events[at[day]]
                days[day].events[at[day]] = fillEvent(o.place && e.location === e.title ? { ...e, location: o.place } : e, o)
                continue
            }
            backups = byAi ? backups : backups.filter(b => !sameName(b.title, o.title))
        }
        const match = findMatch(o, { days, startDate: trip.startDate })
        if (byAi && !match?.sure) { left.push(o); continue }
        if (o.kind === 'flight' && !match) days[i].events = days[i].events.filter(e => !isPlaceholder(e))
        if (o.kind === 'stay' && !match?.sure) {
            // 規劃時一律從第一天住起，訂單寫的是別天
            for (const d of days) d.events = d.events.filter(e => !(e.category === 'stay' && !e.booking && sameName(e.title, o.title)))
        }
        if (o.kind === 'stay' && match?.sure) {
            // 規劃時的住宿先當作整趟都住，訂單上的日期才對
            days[i].events = days[i].events.map(e => e === match.event ? { ...e, location: o.place || e.location, stayInfo: undefined } : e)
        }
        days = applyOrders([{ ...o, keep: true, target: match?.sure ? match.event.id! : '' }], { days, startDate: trip.startDate }).days
    }
    return { days, backups, left }
}
