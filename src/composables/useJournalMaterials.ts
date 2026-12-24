import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTripStore } from '../stores/trip'
import { diary } from '../services/diary'
import { actual } from '../services/actual'
import { dayIsoDate } from '../utils/today'
import { useTripStickers } from './useTripStickers'
import { materialsOf, type DayMaterials, type JournalPage } from '../utils/journal'

export const materialKeys = (m: DayMaterials) => [m.photos, m.notes, m.places, m.tickets, m.routes].flatMap(l => l.map(x => x.key))

/** 目前這趟可以貼進手札的東西：日記照片、文字、地點、車票、路線。旅途中時間到了就會多出來 */
export function useJournalMaterials() {
    const store = useTripStore(), now = ref(new Date())
    let timer: ReturnType<typeof setInterval> | undefined
    onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 60_000) })
    onBeforeUnmount(() => clearInterval(timer))

    const entries = computed(() => (diary.tripId === store.id ? Object.values(diary.entries) : []))
    const day = (index: number, all = false) => materialsOf({ days: store.days, startDate: store.startDate, index, diaries: entries.value, myId: diary.myId, now: now.value, all, actual: actual.tripId === store.id ? actual.stops : {} })
    /** 某一天的素材；-1 是整趟（封面、沒有日期的頁） */
    function materials(index: number, all = false): DayMaterials {
        if (index >= 0) return day(index, all)
        const days = store.days.map((_, i) => day(i, all))
        return {
            photos: days.flatMap(d => d.photos), notes: days.flatMap(d => d.notes), places: days.flatMap(d => d.places),
            tickets: days.flatMap(d => d.tickets), routes: days.flatMap(d => d.routes),
        }
    }
    /** 這一頁是行程的第幾天 */
    function dayOfPage(page: JournalPage, position: number): number {
        if (page.cover) return -1
        if (page.date) return store.days.findIndex((_, i) => dayIsoDate(store.startDate, i) === page.date)
        return !store.startDate && position <= store.days.length ? position - 1 : -1
    }
    const { ofTrip, all: stickers, isExample } = useTripStickers()
    const badgeKeys = computed(() => (isExample.value ? [] : ofTrip.value.map(s => `badge:${s.key}`)))
    const keys = computed(() => [...materialKeys(materials(-1)), ...badgeKeys.value])
    return { materials, dayOfPage, keys, stickers, badgeKeys }
}
