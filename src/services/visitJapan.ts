/** 填 Visit Japan Web 用、只存在這台裝置的：住的城市，和不能改行程的人自己填的住宿。護照資料不問也不存 */
import { ref } from 'vue'
import type { Event } from '../stores/types'
import type { EntryStay } from '../utils/visitJapan'

const KEY = 'easy_trip_vjw_v1'
interface Mine { city: string; stays: Record<string, EntryStay> }
function load(): Mine {
    try {
        const r = JSON.parse(localStorage.getItem(KEY) || '{}')
        return { city: typeof r.city === 'string' ? r.city : '', stays: r.stays && typeof r.stays === 'object' ? r.stays : {} }
    } catch { return { city: '', stays: {} } }
}
export const vjwMine = ref<Mine>(load())
/** 換了地點，之前填的就不算 */
export const stayKey = (e: Event) => `${e.id}|${e.location}`

/** 回傳有沒有存起來；存不了這次還是能用 */
export function saveVjw(p: Partial<Mine>): boolean {
    vjwMine.value = { ...vjwMine.value, ...p }
    try { localStorage.setItem(KEY, JSON.stringify(vjwMine.value)); return true } catch { return false }
}
