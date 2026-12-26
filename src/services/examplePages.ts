/** 範例行程的「我的頁面」：打開範例行程時選單就有；按過的只記在這台裝置，不跟著帳號 */
import { computed, ref, watch } from 'vue'
import { EXAMPLE_PAGES } from '../data/examplePages'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'

const KEY = 'easy_trip_example_page_v1:'
const onExample = ref(false)
/** 目前這趟看得到的範例頁 */
export const examplePages = computed(() => onExample.value ? EXAMPLE_PAGES : [])

/** App.vue 呼叫一次。是不是範例記在 localStorage，不會自己通知，所以換行程、換頁時再看一次 */
export function startExamplePages(path: () => string) {
    const list = useTripListStore(), trip = useTripStore()
    watch([path, () => list.activeTripId, () => trip.id, () => trip.title], () => { onExample.value = !!list.activeTripId && list.isPristineExample(list.activeTripId) }, { immediate: true, flush: 'post' })
}

export function exampleStored(id: string): unknown {
    try {
        const old = JSON.parse(localStorage.getItem(KEY + id) || 'null')
        if (old) return old
    } catch { /* 壞了就從示範內容重來 */ }
    return EXAMPLE_PAGES.find(p => p.id === id)?.saved(useTripStore()) ?? null
}
export function storeExample(id: string, body: string) {
    try { localStorage.setItem(KEY + id, body) } catch { /* 範例沒存到沒關係 */ }
}
