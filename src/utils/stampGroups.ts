/** 印章盒的分組：每顆印章屬於哪一趟、哪個國家 */
import { CITIES, COUNTRY_NAMES, countryFlag } from '../data/cities'
import { resolveDestination } from '../data/destinations'
import { distanceKm } from '../services/tripCheck'
import type { Day, Destination } from '../stores/types'
import type { Stamp } from '../services/stampBox'
import { guessDestination } from './guessDestination'
import { nearestCity } from './passport'
import { dayIsoDate } from './today'

/** 印章記住的行程；行程之後刪掉或改名，印章還知道自己是哪一趟 */
export interface StampTrip { id: string; title: string }
/** 可以對應的行程 */
export interface TripSpan extends StampTrip { start: string; end: string; country: string; countryName: string; example?: boolean }

export type StampGroupMode = 'all' | 'trip' | 'country'
export interface StampGroup { key: string; label: string; flag?: string; sub?: string; stamps: Stamp[] }

/** 沒分到組的那一組 */
export const NO_GROUP = ''
/** 不在任何城市範圍內時（山上、海邊），最近的城市多遠以內還算同一國 */
const COUNTRY_KM = 150
const ISO = /^\d{4}-\d{2}-\d{2}$/

/** 這個位置在哪個國家（國家代號）；附近沒有認得的城市就回空字串，不亂猜 */
export function countryAt(p: { lat: number; lng: number }): string {
    const city = nearestCity(p)
    if (city) return city.country
    let best = '', min = COUNTRY_KM
    for (const [, country, lat, lng] of CITIES) {
        const d = distanceKm(p, { lat, lng })
        if (d != null && d <= min) { min = d; best = country }
    }
    return best
}

/** 從行程內容算出日期範圍和國家；沒有日期的行程對不上印章，回 null */
export function tripSpan(id: string, trip: { title?: string; startDate?: string; days?: Day[]; settings?: { destination?: Destination | null } }, example = false): TripSpan | null {
    const days = trip.days || [], start = trip.startDate || ''
    if (!ISO.test(start) || !days.length) return null
    const votes = new Map<string, number>()
    for (const e of days.flatMap(d => d.events || [])) {
        if (e.category === 'flight' || e.lat == null || e.lng == null) continue
        const c = nearestCity({ lat: e.lat, lng: e.lng })?.country
        if (c) votes.set(c, (votes.get(c) || 0) + 1)
    }
    const dest = resolveDestination(trip.settings?.destination || guessDestination({ title: trip.title, days }))
    const country = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] || dest.id
    return { id, title: trip.title || '沒有名字的行程', start, end: dayIsoDate(start, days.length - 1), country, countryName: COUNTRY_NAMES[country] || dest.country, example }
}

/** 日期落在哪一趟；重疊時目前打開的優先，範例排最後 */
export function tripOnDate(date: string, trips: TripSpan[], activeId = ''): TripSpan | null {
    const rank = (t: TripSpan) => (t.example ? 2 : 0) + (t.id === activeId ? 0 : 1)
    return ISO.test(date) ? trips.filter(t => t.start <= date && date <= t.end).sort((a, b) => rank(a) - rank(b) || b.start.localeCompare(a.start))[0] || null : null
}

/** 印章屬於哪一趟：有選過就照選的（null 是選了「不屬於任何行程」），沒選過用日期對 */
export function tripOfStamp(s: Pick<Stamp, 'trip' | 'date'>, trips: TripSpan[], activeId = ''): StampTrip | TripSpan | null {
    if (s.trip === undefined) return tripOnDate(s.date, trips, activeId)
    if (!s.trip) return null
    const { id, title } = s.trip
    // 本機行程上傳後會換 id，改用同名而且日期對得上的
    return trips.find(t => t.id === id) || trips.find(t => t.title === title && t.start <= s.date && s.date <= t.end) || s.trip
}

export function groupStamps(stamps: Stamp[], mode: StampGroupMode, trips: TripSpan[], activeId = ''): StampGroup[] {
    if (mode === 'all') return [{ key: 'all', label: '全部', stamps }]
    const groups = new Map<string, StampGroup & { order: string }>()
    const none: StampGroup = { key: NO_GROUP, label: mode === 'trip' ? '沒有行程' : '還不知道國家', stamps: [] }
    for (const s of stamps) {
        const trip = tripOfStamp(s, trips, activeId), span = trip && 'start' in trip ? trip : null
        let key = '', label = '', order = '', extra: Partial<StampGroup> = {}
        if (mode === 'trip' && trip) {
            key = trip.id
            label = trip.title
            order = span?.start || s.date
            extra = { sub: order.slice(0, 7).replace('-', '.') }
        } else if (mode === 'country') {
            const code = (s.place && countryAt(s.place)) || span?.country || ''
            label = COUNTRY_NAMES[code] || span?.countryName || ''
            // 自訂目的地沒有代號，用國名分
            key = label && (COUNTRY_NAMES[code] ? code : label)
            extra = COUNTRY_NAMES[code] ? { flag: countryFlag(code) } : {}
        }
        if (!key) { none.stamps.push(s); continue }
        const g = groups.get(key) || { key, label, order, ...extra, stamps: [] }
        g.stamps.push(s)
        groups.set(key, g)
    }
    const list = [...groups.values()].sort((a, b) => (mode === 'trip' ? b.order.localeCompare(a.order) : b.stamps.length - a.stamps.length))
    return none.stamps.length ? [...list, none] : list
}
