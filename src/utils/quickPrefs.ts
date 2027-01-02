/** 阿琵的快速動作、日期列寫法、往左滑做什麼（只有手機用到）。存取在 src/services/quick.ts */
import { MENU_ITEMS, type MenuItem } from '../data/menuItems'
import { menuEntries, type MenuPrefs } from './menuPrefs'

export interface QuickAction {
  id: string
  label: string
  icon: string
  /** 開通 AI 才能用 */
  ai?: boolean
  /** 打開選單裡的一頁、自己的頁面或連結 */
  item?: MenuItem
}

export const QUICK_ACTIONS: QuickAction[] = [
  { id: 'receipt', label: '拍收據', icon: 'fa-solid fa-camera', ai: true },
  { id: 'expense', label: '記一筆', icon: 'fa-solid fa-calculator' },
  { id: 'arrive', label: '到了', icon: 'fa-solid fa-check' },
  { id: 'snap', label: '拍一下', icon: 'fa-solid fa-mountain-sun' },
  { id: 'ticket', label: '出示票券', icon: 'fa-solid fa-qrcode' },
  { id: 'find', label: '找東西', icon: 'fa-solid fa-magnifying-glass' },
  { id: 'menu', label: '拍菜單', icon: 'fa-solid fa-language', ai: true },
  { id: 'nav', label: '導航', icon: 'fa-solid fa-diamond-turn-right' },
  { id: 'train', label: '末班車', icon: 'fa-solid fa-train-subway' },
  { id: 'weather', label: '天氣', icon: 'fa-solid fa-cloud-sun' },
  { id: 'park', label: '東西放哪', icon: 'fa-solid fa-square-parking' },
  { id: 'meet', label: '約集合', icon: 'fa-solid fa-flag' },
  { id: 'lot', label: '阿琵抽籤', icon: 'fa-solid fa-dice' },
  { id: 'taxi', label: '計程車卡', icon: 'fa-solid fa-taxi' },
  { id: 'food', label: '飲食卡', icon: 'fa-solid fa-utensils' },
  { id: 'stay', label: '回住宿', icon: 'fa-solid fa-bed' },
  { id: 'diary', label: '寫日記', icon: 'fa-solid fa-feather' },
  { id: 'replan', label: '計畫有變', icon: 'fa-solid fa-arrows-rotate', ai: true },
  { id: 'ai', label: 'AI 助理', icon: 'fa-solid fa-wand-magic-sparkles', ai: true },
]
/** 本來就在底部選單，或已經有同樣動作的 */
const SKIP = ['today', 'itinerary', 'accounting', 'ai-snap']

export const SLOTS = 5
/** 沒開通 AI 就用「導航」代替拍收據 */
export const defaultSlots = (ai: boolean) => [ai ? 'receipt' : 'nav', 'expense', 'arrive', 'ticket', 'find']

export type SwipeLeft = 'expense' | 'ticket' | 'nav'
export type DayLabel = 'date' | 'day' | 'both'
export const SWIPE_LEFT: SwipeLeft[] = ['expense', 'ticket', 'nav']
export const DAY_LABELS: { id: DayLabel; name: string }[] = [{ id: 'date', name: '日期' }, { id: 'day', name: '第幾天' }, { id: 'both', name: '都顯示' }]

export interface QuickPrefs {
  /** 五格各放什麼，空字串是空著；空陣列是沒改過，用預設 */
  slots: string[]
  left: SwipeLeft
  label: DayLabel
}

/** 存的內容整理過再用；認不得的 id 留著，可能是比較新的版本或別趟才有的連結 */
export function cleanQuick(raw: unknown): QuickPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = Array.isArray(r.slots) && r.slots.length === SLOTS ? r.slots.map(x => typeof x === 'string' && x.length <= 40 ? x : '') : []
  return {
    slots: list.map((id, i) => list.indexOf(id) === i ? id : ''),
    left: SWIPE_LEFT.includes(r.left as SwipeLeft) ? r.left as SwipeLeft : 'expense',
    label: DAY_LABELS.some(l => l.id === r.label) ? r.label as DayLabel : 'date',
  }
}

/** 可以放的功能，分成動作、頁面、自己加的 */
export function quickChoices(menu: MenuPrefs, o: { ai: boolean; tripId: string }): { title: string; list: QuickAction[] }[] {
  const e = menuEntries(menu), wrap = (item: MenuItem): QuickAction => ({ id: item.id, label: item.label, icon: item.icon, item })
  const added = [...e.bar, ...e.more, ...e.off].filter(i => i.group === 'added' && (!i.link?.trip || i.link.trip === o.tripId))
  return [
    { title: '動作', list: QUICK_ACTIONS.filter(a => o.ai || !a.ai) },
    { title: '頁面', list: MENU_ITEMS.filter(i => !SKIP.includes(i.id) && (!i.secret || menu.secret)).map(wrap) },
    { title: '我加的', list: added.map(wrap) },
  ].filter(g => g.list.length)
}

/** 把功能放進第 at 格；已經在別格的話，兩格對調 */
export function putSlot(slots: string[], at: number, id: string): string[] {
  const next = [...slots], from = id ? next.indexOf(id) : -1
  if (from >= 0) next[from] = next[at]
  next[at] = id
  return next
}
