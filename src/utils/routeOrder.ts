/**
 * 一鍵排順路：同一天換個前後順序，少繞一點路。純函式，不用 AI。
 * 距離是直線距離，交通時間照距離估；已訂、吃飯、有班次的站和住宿留在原本的時間。
 */
import type { Event } from '../stores/types'
import { distanceKm, shiftedEvent, travelMinutes } from '../services/tripCheck'
import { travelOf, type Point } from './stepPlan'
import { parseTime, stringifyTime } from './time'

/** 至少少走這麼多才建議，省一點點不值得改 */
export const MIN_SAVE_KM = 0.5
const MIN_SAVE_RATIO = 0.1
/** 這個時間以後開始的站多半是夜景、晚上的活動，不動 */
const EVENING = 17 * 60
/** 一天可以動的站到這個數量都是全部排過一次；再多就只試兩兩對調 */
const FULL_SEARCH = 7
/** 沒寫待多久就先當 1 小時 */
const DEFAULT_STAY = 60

const TIMED_WORDS = /夜景|點燈|燈飾|燈光|花火|煙火|日出|夕陽|夕日|晚霞|早市|朝市|夜市|屋台|秀$|表演|演唱會|音樂會|球賽|祭典/
const SCHEDULED = new Set(['express', 'ferry', 'flight'])

export interface OrderContext {
    /** 前一晚、當晚住的地方 */
    from?: Partial<Point> | null
    to?: Partial<Point> | null
    /** 今天已經過了幾分鐘；這之前的站不動 */
    nowMin?: number
    /** 有票、已經到了，或其他不能動的站 */
    keep?: (e: Event) => string | null
}
export interface OrderPlan {
    events: Event[]
    /** 少走幾公里（直線） */
    savedKm: number
    /** 換了位置的站 */
    moved: Set<string>
    /** 不動的站和原因 */
    locked: Map<string, string>
    /** 有幾站的交通要重新查 */
    cleared: number
}

const located = (p?: Partial<Point> | null): p is Point => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)
const start = (e: Event) => parseTime(e.time)
const stayOf = (e: Event) => {
    const span = e.endTime ? parseTime(e.endTime) - start(e) : 0
    return span > 0 ? span : e.duration || DEFAULT_STAY
}
const ceil5 = (m: number) => Math.ceil(m / 5) * 5
const scheduled = (e?: Event) => !!e?.transports?.some(t => SCHEDULED.has(t.type) || t.trainNumber || t.flightNo)

/** 這一站為什麼不能動；可以動就是 null */
function lockOf(e: Event, next: Event | undefined, o: OrderContext): string | null {
    if (e.category === 'stay') return '住宿'
    if (e.category === 'flight' || e.category === 'transport' || scheduled(e) || scheduled(next)) return '有班次'
    if (e.booking?.status === 'booked') return '已訂'
    const extra = o.keep?.(e)
    if (extra) return extra
    if (o.nowMin !== undefined && start(e) <= o.nowMin) return '時間過了'
    if (e.category === 'food') return '吃飯時間'
    if (!located(e)) return '沒有地圖位置'
    if (start(e) >= EVENING || TIMED_WORDS.test(e.title) || (e.endTime && e.endTime < e.time)) return '時間固定'
    return null
}

export function suggestOrder(input: Event[], o: OrderContext = {}): OrderPlan | null {
    if (input.length < 2 || input.some(e => !e.time || !e.id)) return null
    const list = [...input].sort((a, b) => a.time.localeCompare(b.time))
    const locked = new Map<string, string>()
    list.forEach((e, i) => {
        const why = lockOf(e, list[i + 1], o)
        if (why) locked.set(e.id!, why)
    })
    const free = list.flatMap((e, i) => locked.has(e.id!) ? [] : [i])
    if (free.length < 2) return null

    const pathKm = (order: Event[]) => {
        const points = [o.from, ...order, o.to].filter(located)
        return points.reduce((sum, p, i) => sum + (i ? distanceKm(points[i - 1], p)! : 0), 0)
    }
    /** 前一站沒變的話，原本查好的交通還能用 */
    const sameLeg = (order: Event[], i: number) => order[i] === list[0] ? i === 0 : i > 0 && list[list.indexOf(order[i]) - 1] === order[i - 1]
    const travel = (order: Event[], i: number) => {
        if (!i) return 0
        return sameLeg(order, i) && order[i].transports?.length ? travelMinutes(order[i]) : travelOf(order[i - 1], order[i]).min
    }
    /** 原本每一站之前多留的空檔，以及原本就晚到幾分鐘 */
    const gaps = list.map((e, i) => i ? start(e) - start(list[i - 1]) - stayOf(list[i - 1]) - travel(list, i) : 0)

    /** 接出每一站的時間；趕不上固定的站，或排到關門後就是 null */
    function times(order: Event[], relaxed: boolean): number[] | null {
        const out: number[] = []
        for (const [i, e] of order.entries()) {
            const arrive = i ? out[i - 1] + stayOf(order[i - 1]) + travel(order, i) : start(list[0])
            if (locked.has(e.id!)) {
                if (arrive - start(e) > Math.max(0, -gaps[i])) return null
                out.push(start(e))
                continue
            }
            const at = ceil5(arrive + (relaxed ? Math.max(0, gaps[i]) : 0))
            const [open, close] = e.category === 'shop' ? [10 * 60, 20 * 60] : [9 * 60, 17 * 60]
            if (at < Math.min(open, start(e)) || at + stayOf(e) > Math.max(close, start(e) + stayOf(e))) return null
            if (o.nowMin !== undefined && at <= o.nowMin) return null
            out.push(at)
        }
        return out
    }
    const schedule = (order: Event[]) => times(order, true) || times(order, false)

    const baseKm = pathKm(list)
    let best = { km: baseKm, order: list, at: null as number[] | null }
    const consider = (order: Event[]) => {
        const km = pathKm(order)
        if (km >= best.km - 0.01) return false
        const at = schedule(order)
        if (at) best = { km, order: [...order], at }
        return !!at
    }
    if (free.length <= FULL_SEARCH) {
        const order = [...list], rest = free.map(i => list[i])
        const place = (n: number) => {
            if (n === free.length) { consider(order); return }
            for (let k = n; k < rest.length; k++) {
                [rest[n], rest[k]] = [rest[k], rest[n]]
                order[free[n]] = rest[n]
                place(n + 1)
                ;[rest[n], rest[k]] = [rest[k], rest[n]]
            }
        }
        place(0)
    } else {
        const improve = () => free.some((a, x) => free.slice(x + 1).some(b => {
            const order = [...best.order]
            ;[order[a], order[b]] = [order[b], order[a]]
            return consider(order)
        }))
        while (improve()) { /* 換到沒有更順的為止 */ }
    }

    const savedKm = baseKm - best.km
    if (!best.at || savedKm < MIN_SAVE_KM || savedKm < baseKm * MIN_SAVE_RATIO) return null
    let cleared = 0
    const events = best.order.map((e, i): Event => {
        const next = locked.has(e.id!) ? { ...e } : { ...e, ...shiftedEvent(e, stringifyTime(best.at![i])) }
        if (sameLeg(best.order, i) || !e.transports?.length) return next
        cleared++
        return { ...next, transports: [] }
    })
    return { events, savedKm, cleared, locked, moved: new Set(best.order.filter((e, i) => e !== list[i]).map(e => e.id!)) }
}

export const kmText = (km: number) => km < 1 ? `${Math.round(km * 10) * 100} 公尺` : `${km < 10 ? km.toFixed(1).replace('.0', '') : Math.round(km)} 公里`
