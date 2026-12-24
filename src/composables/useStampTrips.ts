import { computed } from 'vue'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { passportEntries } from '../services/passport'
import { tripSpan, type TripSpan } from '../utils/stampGroups'

/** 印章可以對應的行程：這台裝置上的行程，加上護照裡有、但這台裝置沒下載的 */
export function useStampTrips() {
    const list = useTripListStore(), store = useTripStore()
    const activeId = computed(() => list.activeTripId)
    const trips = computed<TripSpan[]>(() => {
        const out: TripSpan[] = []
        for (const t of list.trips) {
            let span: TripSpan | null = null
            try {
                span = tripSpan(t.id, t.id === list.activeTripId ? store : JSON.parse(localStorage.getItem(getTripStorageKey(t.id)) || '{}'), list.isPristineExample(t.id))
            } catch (e) {
                console.warn('[stampTrips] 行程讀不出來', t.id, e)
            }
            if (span) out.push(span)
        }
        for (const [id, e] of Object.entries(passportEntries.value)) {
            if (out.some(t => t.id === id || (t.title === e.title && t.start === e.start))) continue
            out.push({ id, title: e.title, start: e.start, end: e.end, country: e.country, countryName: e.countryName })
        }
        return out.sort((a, b) => b.start.localeCompare(a.start))
    })
    return { trips, activeId }
}
