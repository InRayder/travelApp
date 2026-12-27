/** 口袋書怎麼排：每趟一份，只存在這台裝置 */
import { ref } from 'vue'

export type BookBack = 'game' | 'color' | 'none'
export interface BookPrefs { pages?: unknown; back?: BookBack; /** 賓果重抽幾次 */ seed?: number }

const KEY = 'easy_trip_booklet_v1', KEEP = 30
function load(): Record<string, BookPrefs> {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} }
}
const all = ref(load())
export const reloadBooks = () => { all.value = load() }
export const bookPrefs = (tripId: string): BookPrefs => all.value[tripId] || {}
export function saveBook(tripId: string, next: Partial<BookPrefs>) {
    const { [tripId]: old, ...rest } = all.value
    // 最近改的放最後，太多趟就丟掉最舊的
    all.value = Object.fromEntries([...Object.entries(rest), [tripId, { ...old, ...next }] as const].slice(-KEEP))
    try { localStorage.setItem(KEY, JSON.stringify(all.value)) } catch { /* 存不了就這次有效 */ }
}
