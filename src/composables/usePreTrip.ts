import { computed, watch, type Ref } from 'vue'
import { COUNTDOWN_TASKS } from '../data/countdownTasks'
import { useTripStore } from '../stores/trip'
import { SHARED_PREP } from '../utils/listSplit'
import { PRE_TRIP, tidyPreTrip } from '../utils/preTrip'
import { tripPhase } from '../utils/today'

/**
 * 今天頁和清單共用的「行前準備」；分成兩份時，全團辦一次的在大家的「共同準備」。
 * 出發前、能編輯的人打開時順手整理好存起來；不能存的旅伴，items 給的是整理好的樣子。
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
    const part = (id: string) => computed(() => {
        const split = store.listsSplit, mine = split && id === PRE_TRIP
        const items = store.checklists.find(c => c.id === id)?.items || []
        if (daysUntil.value === null || (!split && id !== PRE_TRIP)) return { items, tidy: null }
        const tasks = split ? COUNTDOWN_TASKS.filter(t => !t.shared === mine) : COUNTDOWN_TASKS
        const handled = (mine && store.myLists?.handled) || store.settings.preTripTasks || []
        const tidy = tidyPreTrip({ items, handled }, store.destination.id, booked.value, tasks)
        return { items: tidy?.items || items, tidy }
    })
    const own = part(PRE_TRIP), together = part(SHARED_PREP)
    watch(() => own.value.tidy, t => { if (t) store.setPreTrip(t) }, { immediate: true })
    watch(() => together.value.tidy, t => { if (t) store.setPreTrip(t, SHARED_PREP) }, { immediate: true })
    /** list：在哪個分類，打勾時要用 */
    const items = computed(() => [...own.value.items.map(i => ({ ...i, list: PRE_TRIP })), ...together.value.items.map(i => ({ ...i, list: SHARED_PREP }))])
    return { items, daysUntil }
}
