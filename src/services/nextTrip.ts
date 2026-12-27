/** 下一趟要出發的行程（範例不算）。沒打開的行程讀這台裝置上存的那份 */
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { localIsoDate } from '../utils/today'
import { nextTripOf, type NextTrip } from '../utils/yearRecap'

export function nextTrip(now = new Date()): NextTrip | null {
    const list = useTripListStore(), store = useTripStore()
    return nextTripOf(list.trips.filter(t => !list.isPristineExample(t.id)).map(t => {
        if (t.id === store.id) return { title: store.title, start: store.startDate || '' }
        try { return { title: t.title, start: String(JSON.parse(localStorage.getItem(getTripStorageKey(t.id)) || '{}').startDate || '') } } catch { return { title: '', start: '' } }
    }), localIsoDate(now))
}
