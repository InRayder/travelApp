/** 主畫面的阿琵（左上角頭像、手機中間的按鈕）後面放什麼：只記在這台裝置，手機和電腦可以不一樣 */
import { ref } from 'vue'

export type HomeBack = 'weather' | 'wardrobe'
export const HOME_BACKS: { id: HomeBack; name: string; hint: string }[] = [
    { id: 'weather', name: '天氣和地點', hint: '跟著下一站和當地天氣換' },
    { id: 'wardrobe', name: '衣櫃的背景', hint: '跟著放在主畫面的那一套' },
]
const KEY = 'easy_trip_home_back_v1'
const read = (): HomeBack | '' => { try { const v = localStorage.getItem(KEY); return v === 'weather' || v === 'wardrobe' ? v : '' } catch { return '' } }

/** 空的是還沒選：頭像跟著天氣，手機中間的按鈕跟著衣櫃 */
export const homeBack = ref<HomeBack | ''>(read())
export function setHomeBack(v: HomeBack) {
    homeBack.value = v
    try { localStorage.setItem(KEY, v) } catch { /* 存不下就這次有效 */ }
}
