import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import { refunds } from '../../services/refunds'
import { refundPeople } from '../../utils/taxRefund'

/** 這趟的退稅清單，照護照分人 */
export function useRefunds() {
    const store = useTripStore()
    const people = computed(() => refundPeople(store.expenses, refunds.tripId === store.id ? refunds.marks : {}, store.days, store.startDate))
    const sum = (k: 'todo' | 'waiting' | 'done' | 'tax' | 'got') => people.value.reduce((n, p) => n + p[k], 0)
    const total = computed(() => ({ todo: sum('todo'), waiting: sum('waiting'), done: sum('done'), tax: sum('tax'), got: sum('got') }))
    return { people, total }
}
