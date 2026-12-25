/**
 * 雨天提醒：哪一天、哪幾站在戶外又會下雨，可以跟哪一站對調。純函式，不用 AI。
 */
import type { Day, Event } from '../stores/types'
import type { PlaceKind } from '../data/placeKinds'
import type { DayWeather } from '../services/weather'
import { distanceKm } from '../services/tripCheck'
import { kindOf } from './placeKind'
import { parseTime } from './time'

/** 看幾天內的預報；再遠就不準了 */
export const RAIN_DAYS = 6
/** 降雨機率到這裡算會下雨；要換過去的時段低於 DRY 才算放晴 */
export const WET = 60
export const DRY = 40
/** 只跟這麼近的站對調，免得換了反而跑很遠 */
export const NEAR_KM = 15

const OUTDOOR = new Set<PlaceKind>(['shrine', 'temple', 'castle', 'heritage', 'oldtown', 'zoo', 'park', 'view', 'garden', 'nature', 'beach', 'port', 'light'])
const INDOOR = new Set<PlaceKind>(['museum', 'art', 'aquarium'])
const OUTDOOR_WORDS = /公園|步道|登山|健行|瀑布|溪谷|湖|海岸|海邊|露營|騎車|單車|散步|賞[櫻楓花]|花火|煙火|燈飾|點燈|草原|農場|牧場/

export const isOutdoor = (e: Event) => {
    if (e.category !== 'fun') return false
    const kind = kindOf(e)
    return kind ? OUTDOOR.has(kind) : OUTDOOR_WORDS.test(e.title)
}
/** 下雨也能去的：館類和逛街 */
export const isIndoor = (e: Event) => {
    if (e.category === 'shop') return kindOf(e) !== 'oldtown'
    const kind = kindOf(e)
    return e.category === 'fun' && !!kind && INDOOR.has(kind)
}

/** 這個時段最高的降雨機率；沒有逐時資料就看整天的 */
export function rainDuring(e: Pick<Event, 'time' | 'endTime'>, w: DayWeather): number | null {
    const from = parseTime(e.time), to = e.endTime ? Math.max(parseTime(e.endTime), from) : from + 60
    // 逐時是每 3 小時一筆，前後各管 1.5 小時
    const hits = w.hours.filter(h => h.rain !== null && h.hour * 60 + 90 > from && h.hour * 60 - 90 < to).map(h => h.rain!)
    return hits.length ? Math.max(...hits) : w.rain
}

export interface RainSwap { event: Event; /** 在哪一天；null 是備案 */ day: number | null }
export interface RainStop { event: Event; rain: number; /** 訂好了，不建議換 */ booked: boolean; swap: RainSwap | null }
export interface RainDay { day: number; snow: boolean; stops: RainStop[] }

const locked = (e: Event) => e.booking?.status === 'booked'

/** weather[i] 是第 i 天的預報，沒有就 null；after 是今天已經過了幾分鐘（今天以前的站不看） */
export function rainyDays(days: Day[], backups: Event[], weather: (DayWeather | null)[], today = -1, nowMin = 0): RainDay[] {
    const out: RainDay[] = []
    const used = new Set<Event>()
    const ahead = (day: number, e: Event) => day > today || (day === today && parseTime(e.time) > nowMin)
    days.forEach((d, day) => {
        const w = weather[day]
        if (!w || day < today) return
        const wet = (d.events || []).filter(e => e.time && ahead(day, e) && isOutdoor(e) && (rainDuring(e, w) ?? 0) >= WET)
        if (!wet.length) return
        const stops = wet.map((event): RainStop => {
            const booked = locked(event)
            const swap = booked || !event.id ? null : findSwap(event, day)
            if (swap) used.add(swap.event)
            return { event, rain: rainDuring(event, w)!, booked, swap }
        })
        out.push({ day, snow: (w.code >= 71 && w.code <= 77) || w.code === 85 || w.code === 86, stops })
    })
    return out

    function findSwap(event: Event, day: number): RainSwap | null {
        const near = (e: Event) => { const km = distanceKm(event, e); return km === null ? null : km <= NEAR_KM }
        const ok = (e: Event) => !!e.id && !used.has(e) && !locked(e) && isIndoor(e)
        // 備案不知道在哪裡也可以，但知道很遠的不要
        const spare = backups.find(e => ok(e) && near(e) !== false)
        if (spare) return { event: spare, day: null }
        for (const [i, d] of days.entries()) {
            const w = weather[i]
            if (i === day || !w) continue
            const hit = (d.events || []).find(e => ok(e) && e.time && ahead(i, e) && near(e) === true && (rainDuring(e, w) ?? 100) < DRY)
            if (hit) return { event: hit, day: i }
        }
        return null
    }
}

/**
 * 兩站對調：各自換到對方的時段。原本的交通是從別的地方出發，對調後不能用，所以清掉。
 * 換成備案時，原本那站放進備案。回傳新的內容，不改原本的。
 */
export function swapStops(days: Day[], backups: Event[], a: { day: number; id: string }, b: { day: number | null; id: string }): { days: Day[]; backups: Event[] } | null {
    const from = days[a.day]?.events.find(e => e.id === a.id)
    const to = (b.day === null ? backups : days[b.day]?.events || []).find(e => e.id === b.id)
    if (!from || !to || from === to) return null
    const at = (e: Event, slot: Event): Event => ({ ...e, time: slot.time, endTime: slot.endTime, duration: slot.duration, transports: [] })
    const put = (list: Event[], old: Event, next: Event) => list.map(e => e === old ? next : e)
    const out = days.map((d, i) => {
        let events = d.events
        if (i === a.day) events = put(events, from, at(to, from))
        if (i === b.day) events = put(events, to, at(from, to))
        return events === d.events ? d : { ...d, events }
    })
    return { days: out, backups: b.day === null ? put(backups, to, { ...from, transports: [] }) : backups }
}
