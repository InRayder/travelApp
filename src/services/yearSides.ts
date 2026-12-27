/** 年度回顧要的「和誰去、計畫和實際」：護照沒有存，從這台裝置上的行程讀。只在這台裝置上算，不會另外存 */
import { normalizeSavedTrip } from '../stores/tripCore/migrations'
import { useAuthStore } from '../stores/auth'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import { buildTripSide } from '../utils/tripSide'
import { travelerList } from '../utils/travelers'
import type { TripSide } from '../utils/yearRecap'
import { stopsOfTrip } from './actual'

/** 雲端的「沒去」紀錄讀太久就用這台裝置的，不讓圖卡一直等 */
const WAIT = 4000

export async function loadYearSides(ids: string[]): Promise<Record<string, TripSide>> {
    const list = useTripListStore(), user = useAuthStore().user, out: Record<string, TripSide> = {}
    await Promise.all(ids.map(async id => {
        const meta = list.trips.find(t => t.id === id), raw = meta && localStorage.getItem(getTripStorageKey(id))
        if (!raw) return
        try {
            const trip = normalizeSavedTrip(JSON.parse(raw)), local = await stopsOfTrip(id, '')
            const stops = meta.cloud && user ? await Promise.race([stopsOfTrip(id, user.uid), new Promise<typeof local>(r => setTimeout(() => r(local), WAIT))]) : local
            out[id] = buildTripSide({
                days: trip.days, stops, names: travelerList(trip.travelers, trip.travelerNames).map(t => t.name),
                myNames: user?.name ? [user.name.trim()] : [], owner: !meta.cloud || meta.role === 'owner',
            })
        } catch (e) { console.warn('[year] 讀不到行程', id, e) }
    }))
    return out
}
