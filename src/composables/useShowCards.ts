import { reactive } from 'vue'
import { useTripStore } from '../stores/trip'
import type { Event } from '../stores/types'

/** 給店員、司機看的大字卡（全域一個，掛在 App.vue）：會話、今天、怎麼去都能叫出來。id 是要給司機看的那一站 */
export const showCards = reactive({ mode: '' as '' | 'pick' | 'fill' | 'taxi' | 'diet' | 'food', id: '', title: '', location: '' })

/** 有當地地址就直接全螢幕，沒有就先補；不能改行程的人直接看現有的字 */
export function openTaxi(e: Event) {
    const store = useTripStore()
    Object.assign(showCards, { id: e.id || '', title: e.title, location: e.location || '', mode: e.local?.addr || !store.canEditTrip || !e.id ? 'taxi' : 'fill' })
}
