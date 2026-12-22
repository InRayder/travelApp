/**
 * 交通段與票券的綁定、票價。
 * 有票價的票券包含的那段：cost 變 0（錢已經付在票券上），單買票價留在 fare，解除綁定時還原。
 * 「交通」類的站，站的費用 = 各段車資加總，所以一起調整。
 */
import type { Day, Event, Transport, TransportPass } from '../stores/types'

const num = (v: unknown) => Math.max(0, Number(v) || 0)

/** 交通段的代號：哪一站的第幾段 */
export const legKey = (e: Event, index: number) => `${e.id || `${e.time}|${e.title}`}:${index}`

export function forEachLeg(days: Day[], fn: (e: Event, t: Transport, key: string, dayIndex: number) => void): void {
    days.forEach((d, di) => (d.events || []).forEach(e => (e.transports || []).forEach((t, i) => fn(e, t, legKey(e, i), di))))
}

export const isPriced = (p?: TransportPass | null) => num(p?.price) > 0

/** 只有一段要付錢、那段又沒寫票價時，「交通」類那站的費用就是它的票價 */
function soleFare(e: Event, t: Transport): number {
    if (e.category !== 'transport' || num(t.cost) || num(t.fare)) return 0
    const paid = (e.transports || []).filter(x => x.type !== 'walk')
    return paid.length === 1 && paid[0] === t ? num(e.cost) : 0
}

/** 這段單買多少錢，不知道回傳 0 */
export const fareOf = (e: Event, t: Transport): number => num(t.fare) || num(t.cost) || soleFare(e, t)

/** 改這段要付的錢，「交通」類的站跟著改總額 */
function setCost(e: Event, t: Transport, cost: number, before = num(t.cost)): void {
    if (e.category === 'transport') e.cost = Math.max(0, num(e.cost) - before) + cost
    t.cost = cost
}

export function bindLeg(e: Event, t: Transport, passId: string | undefined, passes: TransportPass[]): void {
    const covered = !!passId && isPriced(passes.find(p => p.id === passId))
    const fare = fareOf(e, t)
    const before = num(t.cost) || soleFare(e, t)
    if (passId) t.passId = passId
    else delete t.passId
    if (covered) {
        if (fare) t.fare = fare
        setCost(e, t, 0, before)
    } else if (num(t.fare)) {
        delete t.fare
        setCost(e, t, fare, before)
    }
}

export function setLegFare(e: Event, t: Transport, fare: number, ai = false): void {
    const value = Math.round(num(fare))
    // 已經用票券搭的（cost 是 0）只改單買票價，不改要付的錢
    if (num(t.fare) || (t.passId && !num(t.cost))) {
        if (value) t.fare = value
        else delete t.fare
    } else {
        setCost(e, t, value, num(t.cost) || soleFare(e, t))
    }
    if (ai && value) t.fareAi = true
    else delete t.fareAi
}
