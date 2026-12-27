/** 從行程本身整理「和誰去、排了哪些、哪些沒去成」，給年度回顧用。存取在 services/yearSides.ts */
import type { Day } from '../stores/types'
import type { ActualStops } from './actual'
import type { TripSide } from './yearRecap'

const VISIT = new Set<string | undefined>(['fun', 'food', 'shop'])

/** names：旅伴名單（含自己）；myNames：可能是我的名字；owner：行程是我建的，名單第一個就是我 */
export function buildTripSide(o: { days: Day[]; stops: ActualStops; names: string[]; myNames: string[]; owner: boolean }): TripSide {
    const names = o.names.map(n => n.trim()).filter(Boolean), me = names.findIndex(n => n === '我' || o.myNames.includes(n))
    const at = me >= 0 ? me : o.owner ? 0 : -1
    const events = o.days.flatMap(d => d.events || []).filter(e => VISIT.has(e.category) && e.title?.trim())
    return {
        mates: names.filter((_, i) => i !== at), unsure: at < 0 && names.length > 0,
        planned: events.length,
        skipped: events.filter(e => e.id && o.stops[e.id]?.s === 'skipped').map(e => e.title.trim()),
        extra: Object.values(o.stops).filter(s => s.x && s.s === 'visited').length,
    }
}
