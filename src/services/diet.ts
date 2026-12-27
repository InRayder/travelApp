/** 飲食卡勾的東西：只存在這台裝置，不上傳、旅伴看不到 */
import { ref } from 'vue'
import { cleanDiet, type Diet } from '../utils/showCards'

const KEY = 'easy_trip_diet_v1'
const load = (): Diet => { try { return cleanDiet(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { return {} } }
export const diet = ref<Diet>(load())

/** 回傳有沒有存起來；存不了這次還是能用 */
export function saveDiet(d: Diet): boolean {
    diet.value = d
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true } catch { return false }
}
