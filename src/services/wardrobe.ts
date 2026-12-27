/**
 * 阿琵的衣櫃：現在穿的、背景、存起來的幾套。
 * 特色服裝和點數不另外存，永遠從圖鑑算（utils/wardrobe.ts 的 ownedGear、pointsLeft）；用點數換到的才存（buy）。
 * 穿搭跟圖鑑放在一起同步（_wardrobe）。
 */
import { computed, ref, watch } from 'vue'
import { collection, myDoc } from './collection'
import { useNotificationStore } from '../stores/notification'
import { cleanName, cleanOutfit, cleanWardrobe, costOf, gearNames, homeOf, isStarter, joinBought, MAX_LOOKS, ownedGear, pointsLeft, type Outfit, type SavedLook } from '../utils/wardrobe'

const TOLD_KEY = 'easy_trip_wardrobe_told_v1'
const SEEN_KEY = 'easy_trip_wardrobe_seen_v1'

const doc = myDoc('_wardrobe', 'easy_trip_wardrobe_v1:', cleanWardrobe, joinBought)
export const owned = computed(() => ownedGear(collection.value, doc.data.value.buy))
/** 還能用幾點 */
export const points = computed(() => pointsLeft(collection.value, doc.data.value.buy))
/** 現在穿的和背景；行程的紀錄改掉、條件不夠了，就先不顯示那一件 */
export const wearing = computed<{ on: Outfit; bg: string }>(() => {
    const { on, bg } = doc.data.value
    return { on: cleanOutfit(on, owned.value), bg: owned.value.has(`bg:${bg}`) ? bg : 'meadow' }
})
export const looks = computed(() => doc.data.value.saved)
/** 主畫面（今天頁、左上角頭像、手機中間的按鈕）的阿琵穿什麼：選好的那套，沒選就第一套，都沒存就是現在穿的 */
export const homeLook = computed(() => homeOf(looks.value))
export const homeOutfit = computed<Outfit>(() => (homeLook.value ? cleanOutfit(homeLook.value.on, owned.value) : wearing.value.on))
/** 主畫面那一套的背景 */
export const homeBg = computed(() => { const bg = homeLook.value?.bg; return !homeLook.value ? wearing.value.bg : bg && owned.value.has(`bg:${bg}`) ? bg : 'meadow' })
export const setHomeLook = (id: string) => doc.set({ ...doc.data.value, saved: looks.value.map(({ home: _, ...l }) => (l.id === id ? { ...l, home: true as const } : l)) })

/** 換裝或換背景；還沒拿到的會被拿掉 */
export function wear(next: { on?: Outfit; bg?: string }) {
    const bg = next.bg && owned.value.has(`bg:${next.bg}`) ? next.bg : wearing.value.bg
    doc.set({ ...doc.data.value, on: cleanOutfit(next.on || wearing.value.on, owned.value), bg })
}
/** 用點數換一件；點數不夠、已經有了就不換，回傳有沒有換到 */
export function buyGear(key: string): boolean {
    const cost = costOf(key)
    if (!cost || owned.value.has(key) || points.value < cost) return false
    doc.set({ ...doc.data.value, buy: { ...doc.data.value.buy, [key]: cost } })
    return true
}
/** 把現在這一套存起來；滿了回傳 null */
export function saveLook(): SavedLook | null {
    const saved = doc.data.value.saved
    if (saved.length >= MAX_LOOKS) return null
    const names = new Set(saved.map(l => l.name))
    let n = saved.length + 1
    while (names.has(`穿搭 ${n}`)) n++
    const look = { id: crypto.randomUUID(), name: `穿搭 ${n}`, ...wearing.value }
    doc.set({ ...doc.data.value, saved: [...saved, look] })
    return look
}
export function renameLook(id: string, name: string) {
    const clean = cleanName(name)
    if (clean) doc.set({ ...doc.data.value, saved: looks.value.map(l => (l.id === id ? { ...l, name: clean } : l)) })
}
export const removeLook = (id: string) => doc.set({ ...doc.data.value, saved: looks.value.filter(l => l.id !== id) })

const readSet = (key: string): Set<string> => {
    try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return new Set(Array.isArray(v) ? v : []) } catch { return new Set() }
}
const saveSet = (key: string, s: Set<string>) => { try { localStorage.setItem(key, JSON.stringify([...s])) } catch { /* 存不下就算了，下次再說一次 */ } }

/** 圖鑑解鎖的才要通知、標「新」；一開始就有的、自己用點數換的不用 */
const isNews = (key: string) => !isStarter(key) && !costOf(key)
/** 還沒在衣櫃看過的標「新」 */
const seen = ref(readSet(SEEN_KEY))
export const newGear = computed(() => new Set([...owned.value].filter(k => isNews(k) && !seen.value.has(k))))
export function markGearSeen(keys: Iterable<string>) {
    const next = new Set([...seen.value, ...keys])
    if (next.size === seen.value.size) return
    seen.value = next
    saveSet(SEEN_KEY, next)
}

/** 拿到新裝扮時說一聲，排在新貼紙的通知後面；App.vue 呼叫一次 */
export function startWardrobe() {
    const notify = useNotificationStore(), told = readSet(TOLD_KEY)
    let timer: ReturnType<typeof setTimeout> | undefined
    watch(() => [...owned.value].join(), () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
            const news = [...owned.value].filter(k => isNews(k) && !told.has(k))
            if (!news.length) return
            news.forEach(k => told.add(k))
            saveSet(TOLD_KEY, told)
            const names = gearNames(news)
            notify.add(names.length === 1 ? `阿琵的衣櫃多了「${names[0]}」` : `阿琵的衣櫃多了 ${names.length} 樣：${names.slice(0, 2).join('、')}${names.length > 2 ? '…' : ''}`, 'success', 6000)
        }, 2600)
    }, { immediate: true })
}
