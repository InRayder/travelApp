import { computed, reactive, ref } from 'vue'
import { actual } from '../services/actual'
import { ticketsOf } from '../services/tickets'
import { useTripStore } from '../stores/trip'
import type { Day, Event } from '../stores/types'
import { suggestOrder, type OrderPlan } from '../utils/routeOrder'
import { dayIsoDate, nowMinutes, tonightStay, tripPhase } from '../utils/today'

/** 正在看哪一天的「排順路」；-1 是沒打開。行程頁和體檢都能叫出來 */
export const orderBox = reactive({ day: -1 })

const HIDDEN_KEY = 'easy_trip_order_hidden_v1'
const readHidden = (): string[] => {
    try {
        const v = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]')
        return Array.isArray(v) ? v : []
    } catch { return [] }
}
const hidden = ref(readHidden())
const last = ref<{ day: number; after: string; days: Day[]; backups: Event[] } | null>(null)

export function useRouteOrder() {
    const store = useTripStore()

    function planFor(day: number): OrderPlan | null {
        const events = store.days[day]?.events
        if (!events || !store.canEditTrip) return null
        const now = new Date(), phase = tripPhase(store.startDate, store.days.length, now)
        if (phase.phase === 'after' || (phase.phase === 'during' && day < phase.dayIndex)) return null
        const isToday = phase.phase === 'during' && day === phase.dayIndex
        const stay = (i: number) => store.startDate ? tonightStay(store.days, dayIsoDate(store.startDate, i)) : null
        return suggestOrder(events, {
            from: stay(day - 1),
            to: stay(day),
            nowMin: isToday ? nowMinutes(now) : undefined,
            // 還沒到的日子不看「到了」的紀錄：範例行程一開始就放了整趟的示範紀錄
            keep: e => isToday && actual.tripId === store.id && actual.stops[e.id!] ? '已經記錄了' : ticketsOf(e.id).length ? '有票' : null,
        })
    }
    const plans = computed(() => store.days.map((_, i) => planFor(i)))

    /** 按過「不用」的那個順序不再跳出來；之後行程改了會重新建議 */
    const keyOf = (day: number) => `${store.id}:${store.days[day]?.events.map(e => e.id + e.time).join()}`
    const isHidden = (day: number) => hidden.value.includes(keyOf(day))
    function hide(day: number) {
        hidden.value = [...hidden.value, keyOf(day)].slice(-50)
        try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden.value)) } catch { /* 存不下就這次先收起來 */ }
    }

    const content = () => JSON.stringify([store.id, store.days.map(d => d.events), store.backups])
    /** 套用之後行程又有人改過，復原會蓋掉新改的，所以就不給復原了 */
    const undo = computed(() => last.value && last.value.after === content() ? last.value : null)
    function apply(day: number, plan: OrderPlan): boolean {
        const before = store.replaceStops(store.days.map((d, i) => i === day ? { ...d, events: plan.events } : d), store.backups)
        if (before) last.value = { ...before, day, after: content() }
        return !!before
    }
    function back() {
        if (undo.value) store.replaceStops(undo.value.days, undo.value.backups)
        last.value = null
    }
    return { plans, isHidden, hide, undo, apply, back }
}
