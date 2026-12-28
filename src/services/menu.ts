/**
 * 自訂選單和連結：只影響自己，登入後跟著帳號（放在 users/{uid}/collection/_menu，跟圖鑑一起同步）。
 * 登入的帳號還沒排過時，先沿用這台裝置沒登入時排的。
 */
import { computed, ref, watch } from 'vue'
import { collectionState, myDoc } from './collection'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { activePages } from './myPages'
import { examplePages } from './examplePages'
import { secretOn } from './secret'
import { resolveLayoutMode } from '../composables/useLayoutMode'
import { cleanMenu, fillLink, isSorted, placesOf, type LinkVars, type MenuPrefs } from '../utils/menuPrefs'
import { DEFAULT_PHONE_BAR, type MenuItem } from '../data/menuItems'
import { localIsoDate, tripPhase } from '../utils/today'

const KEY = 'easy_trip_menu_v1:'
/** 上次畫面上的樣子：打開 App 還在讀登入狀態時先用，選單才不會跳一下 */
const LAST_KEY = 'easy_trip_menu_last_v1'
const read = (key: string) => { try { return cleanMenu(JSON.parse(localStorage.getItem(key) || 'null')) } catch { return cleanMenu(null) } }

const doc = myDoc('_menu', KEY, cleanMenu)
const last = ref(read(LAST_KEY))

const pages = computed<MenuItem[]>(() => [...examplePages.value, ...activePages.value].map(p => ({ id: p.id, to: `/pages/${p.id}`, label: p.name, icon: `fa-solid fa-${p.icon}`, group: 'added', color: p.color })))

export const menuPrefs = computed<MenuPrefs>(() => {
  const p = { ...stored.value, pages: pages.value, secret: secretOn.value }
  // 沒排過的人在手機上用手機的預設順序
  return isSorted(p) || resolveLayoutMode(window.innerWidth, window.innerHeight) !== 'phone' ? p : { ...p, ...placesOf(p), bar: [...DEFAULT_PHONE_BAR] }
})
const stored = computed<MenuPrefs>(() => {
  if (!useAuthStore().ready) return last.value
  const mine = doc.data.value, uid = collectionState.uid
  // 存過（包含按了恢復預設）就用帳號的
  return uid && !localStorage.getItem(KEY + uid) ? read(KEY + 'me') : mine
})

export const saveMenu = (next: MenuPrefs) => doc.set(next)

/** 頁面刪掉了，選單的順序裡也拿掉 */
export function dropFromMenu(id: string) {
  const p = stored.value, out = (ids: string[]) => ids.filter(x => x !== id)
  if ([...p.bar, ...p.more, ...p.off].includes(id)) saveMenu({ bar: out(p.bar), more: out(p.more), off: out(p.off), links: p.links })
}

/** 點過標「新」的功能就不再標 */
export function seenNew(item: MenuItem) {
  if (item.isNew) saveMenu({ ...placesOf(menuPrefs.value), links: menuPrefs.value.links })
}

/** App.vue 呼叫一次：記住現在的樣子 */
export function startMenu() {
  const auth = useAuthStore()
  watch(() => auth.ready && JSON.stringify(stored.value), body => {
    if (!body) return
    try { localStorage.setItem(LAST_KEY, body) } catch { /* 存不下就算了，下次打開選單會晚一點才換 */ }
  }, { immediate: true })
}

/** 連結要帶入的資料：旅途中用今天的日期，其他時候用出發日 */
export function linkVars(now = new Date()): LinkVars {
  const store = useTripStore(), d = store.destination, today = localIsoDate(now)
  const during = tripPhase(store.startDate, store.days.length, now).phase === 'during'
  return { 城市: d.city || d.country, 國家: d.country, 日期: during ? today : store.startDate || today }
}

export function openLink(item: MenuItem) {
  if (item.link) window.open(fillLink(item.link.url, linkVars()), '_blank', 'noopener')
}
