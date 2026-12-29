import { computed, watch, type Ref } from 'vue'
import { useTripStore } from '../stores/trip'
import { PRE_TRIP, tidyPreTrip } from '../utils/preTrip'
import { tripPhase } from '../utils/today'

/**
 * 今天頁和清單共用的「行前準備」。出發前、能編輯的人打開時順手整理好存起來；
 * 只能看的旅伴不能存，items 給的是整理好的樣子。
 */
export function usePreTrip(now?: Ref<Date>) {
    const store = useTripStore()
    const phase = computed(() => tripPhase(store.startDate, store.days.length, now?.value || new Date()))
    /** 距離出發幾天；不是出發前就是 null */
    const daysUntil = computed(() => phase.value.phase === 'before' ? phase.value.daysUntil : null)
    /** 住宿和機票都標了「已訂」，「訂好機票與住宿」自動打勾 */
    const booked = computed(() => {
        const list = store.days.flatMap(d => d.events || []).filter(e => e.category === 'stay' || e.category === 'flight')
        return list.length > 0 && list.every(e => e.booking?.status === 'booked')
    })
    const raw = computed(() => store.checklists.find(c => c.id === PRE_TRIP)?.items || [])
    const tidy = computed(() => daysUntil.value === null ? null
        : tidyPreTrip({ items: raw.value, handled: store.settings.preTripTasks || [] }, store.destination.id, booked.value))
    const items = computed(() => tidy.value?.items || raw.value)
    watch(tidy, t => { if (t && store.canEditTrip) store.setPreTrip(t) }, { immediate: true })
    return { items, daysUntil }
}
