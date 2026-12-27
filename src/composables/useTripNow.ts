import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { useNotificationStore } from '../stores/notification'
import { actual, setStop } from '../services/actual'
import { hm, liveNowNext, recorded, type ActualStop, type ActualStops } from '../utils/actual'
import { dayIsoDate, nowMinutes, tonightStay, tripPhase } from '../utils/today'
import type { Event } from '../stores/types'

/** 預覽和範例行程按的「到了」：只是試試看，不存。今天、行程、快速動作共用同一份 */
export const demoStops = ref<ActualStops>({})
export function setDemoStop(id: string, stop: Omit<ActualStop, 'at'> | null) {
    const { [id]: _old, ...rest } = demoStops.value
    demoStops.value = stop ? { ...rest, [id]: { ...stop, at: new Date().toISOString() } } : rest
}

const now = ref(new Date())
let users = 0
let timer: ReturnType<typeof setInterval> | undefined

/** 旅途中的現在：第幾天、現在和下一站、到了的紀錄（手機的行程頁和快速動作用） */
export function useTripNow() {
    const store = useTripStore(), list = useTripListStore()
    onMounted(() => { now.value = new Date(); if (users++ === 0) timer = setInterval(() => { now.value = new Date() }, 30_000) })
    onBeforeUnmount(() => { if (--users === 0) clearInterval(timer) })

    const phase = computed(() => tripPhase(store.startDate, store.days.length, now.value))
    /** 今天是第幾天；不在旅途中是 -1 */
    const today = computed(() => phase.value.phase === 'during' ? phase.value.dayIndex : -1)
    const demo = computed(() => phase.value.phase === 'during' && list.isPristineExample(list.activeTripId))
    /** 出發前不看紀錄：範例行程一開始就放了整趟的示範紀錄 */
    const stops = computed<ActualStops>(() => phase.value.phase === 'before' || phase.value.phase === 'empty' ? {} : demo.value ? demoStops.value : actual.tripId === store.id ? actual.stops : {})
    const recOf = (e: Event) => { const r = e.id ? stops.value[e.id] : undefined; return recorded(r) ? r : null }
    const todayEvents = computed(() => store.days[today.value]?.events || [])
    const live = computed(() => liveNowNext(todayEvents.value, nowMinutes(now.value), stops.value))
    const stay = computed(() => today.value >= 0 ? tonightStay(store.days, dayIsoDate(store.startDate, today.value)) : null)
    /** 這一天能不能記：旅途中只能記到今天，回國後都能補 */
    const canMark = (day: number) => phase.value.phase === 'after' || (today.value >= 0 && day <= today.value)

    function put(id: string, stop: Omit<ActualStop, 'at'> | null) {
        if (demo.value) setDemoStop(id, stop)
        else if (!setStop(id, stop)) useNotificationStore().add('這台裝置的空間不夠，紀錄沒有存起來', 'error')
    }
    /** 記一站到了；過去的日子不知道幾點，只記有去。回傳復原用的動作 */
    function mark(e: Event, day: number): { time: string; undo: () => void } {
        now.value = new Date()
        const before = recOf(e), isToday = day === today.value, a = isToday ? hm(now.value) : ''
        put(e.id!, { s: 'visited', by: isToday ? 'checkin' : 'manual', d: dayIsoDate(store.startDate, day), p: before?.p || e.time, t: e.title, c: e.category, ...(a ? { a } : {}) })
        return { time: a, undo: () => put(e.id!, before && strip(before)) }
    }
    function unmark(e: Event) {
        const before = recOf(e)
        put(e.id!, null)
        return { undo: () => { if (before) put(e.id!, strip(before)) } }
    }
    const strip = ({ at: _at, ...rest }: ActualStop) => rest
    return { now, phase, today, demo, stops, recOf, todayEvents, live, stay, canMark, mark, unmark }
}
