/** 阿琵的快速動作：只影響自己，登入後跟著帳號（users/{uid}/collection/_quick，規則見 firestore.rules 的 quickOk） */
import { computed } from 'vue'
import { collectionState, myDoc } from './collection'
import { cleanQuick, defaultSlots, type QuickPrefs } from '../utils/quickPrefs'

const KEY = 'easy_trip_quick_v1:'
const doc = myDoc('_quick', KEY, cleanQuick)

const guest = () => { try { return cleanQuick(JSON.parse(localStorage.getItem(KEY + 'me') || 'null')) } catch { return cleanQuick(null) } }
/** 登入的帳號還沒存過時，先沿用這台裝置沒登入時設的 */
export const quickPrefs = computed<QuickPrefs>(() => {
  const mine = doc.data.value, uid = collectionState.uid
  return uid && !localStorage.getItem(KEY + uid) ? guest() : mine
})
export const saveQuick = (patch: Partial<QuickPrefs>) => doc.set({ ...quickPrefs.value, ...patch })
export const slotsNow = (ai: boolean) => quickPrefs.value.slots.length ? quickPrefs.value.slots : defaultSlots(ai)
