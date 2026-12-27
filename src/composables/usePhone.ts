import { computed, onBeforeMount, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue'
import type { Event } from '../stores/types'

/** 手機版的全域面板（元件在 components/phone/PhoneHost.vue）：任何頁面、阿琵的快速動作都能叫出來 */
export type PhoneSheet = '' | 'find' | 'custom' | 'how' | 'weather' | 'train' | 'stay' | 'diary' | 'replan' | 'expense'
/** 找東西是用來找，還是挑一站出示票券、導航 */
export type FindFor = '' | 'ticket' | 'nav'

export const phone = reactive({
    /** 阿琵的扇形選單開著 */
    fan: false,
    sheet: '' as PhoneSheet,
    findFor: '' as FindFor,
    /** 怎麼去、記一筆是哪一站 */
    stop: null as { day: number; event: Event } | null,
    toast: null as { text: string; undo?: () => void; id: number } | null,
})

let timer: ReturnType<typeof setTimeout> | undefined
let n = 0
/** 下面跳一行字，有 undo 就多一個「復原」 */
export function phoneToast(text: string, undo?: () => void) {
    clearTimeout(timer)
    phone.toast = { text, undo, id: ++n }
    timer = setTimeout(() => { phone.toast = null }, undo ? 6000 : 3500)
}

export function openSheet(sheet: PhoneSheet, stop?: { day: number; event: Event }) {
    phone.fan = false
    phone.stop = stop || null
    phone.findFor = ''
    phone.sheet = sheet
}
export function openFind(purpose: FindFor = '') {
    openSheet('find')
    phone.findFor = purpose
}

/** 自己有頁首的頁面：掛著的時候 App.vue 不放共用的頁首 */
const own = ref(0)
export const ownHeader = computed(() => own.value > 0)
export function useOwnHeader(active: Ref<boolean>) {
    let on = false
    const set = (v: boolean) => { if (v !== on) { on = v; own.value += v ? 1 : -1 } }
    onBeforeMount(() => watch(active, set, { immediate: true }))
    onBeforeUnmount(() => set(false))
}

export const buzz = (ms = 10) => { try { navigator.vibrate?.(ms) } catch { /* iPhone 沒有震動 */ } }
