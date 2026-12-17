/**
 * 從目前行程整理出「已經訂好的」：第一天、最後一天的航班，和每一間住宿住哪幾晚。
 * 在空白的天用 AI 生成行程時當固定點，空白那天就知道早上從哪間飯店出發、晚上回哪裡。
 * 入住日用住宿事件所在的那一天，所以入住事件不會被重複加到空白的天。
 */
import type { Day, Event } from '../stores/types'
import { addDaysIso, emptyBooked, type Booked, type BookedFlight } from '../services/bookings'

const nightsOf = (e: Event) => {
    const s = e.stayInfo
    if (!s?.startDate || !s?.endDate) return 1
    const n = Math.round((new Date(s.endDate).getTime() - new Date(s.startDate).getTime()) / 86400000)
    return Number.isFinite(n) && n > 0 ? Math.min(n, 30) : 1
}

function flightOf(e: Event, date: string): BookedFlight {
    const t = e.transports?.find(x => x.type === 'flight')
    return {
        flightNo: t?.flightNo || '',
        from: t?.depAirport || '',
        to: t?.arrAirport || '',
        date,
        dep: t?.dep || e.time || '',
        arr: t?.arr || e.endTime || '',
    }
}

export function tripToBooked(days: Day[], startDate: string): Booked {
    const b = emptyBooked()
    days.forEach((day, i) => {
        const date = addDaysIso(startDate, i)
        if (!date) return
        for (const e of day.events || []) {
            if (e.category === 'stay' && e.title?.trim()) {
                b.stays.push({
                    name: e.title.trim(),
                    checkIn: date,
                    checkOut: addDaysIso(date, nightsOf(e)),
                    ...(e.location && e.location !== e.title ? { address: e.location } : {}),
                    ...(e.stayInfo?.checkIn ? { checkInTime: e.stayInfo.checkIn } : {}),
                    ...(e.stayInfo?.checkOut ? { checkOutTime: e.stayInfo.checkOut } : {}),
                })
            }
        }
    })
    const flights = (i: number) => (days[i]?.events || []).filter(e => e.category === 'flight')
    const first = flights(0)[0]
    if (first) b.outbound = flightOf(first, addDaysIso(startDate, 0))
    const lastIdx = days.length - 1
    const last = lastIdx > 0 ? flights(lastIdx).slice(-1)[0] : undefined
    if (last) b.inbound = flightOf(last, addDaysIso(startDate, lastIdx))
    return b
}
