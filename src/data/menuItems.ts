/**
 * 選單項目只有這一份，手機、iPad、電腦都用它，名稱和圖示才會一致。
 * 新增頁面時在這裡加一項；哪些直接放在選單列由 BAR 決定，其他的進「更多」。
 */
export type MenuAction = 'snap' | 'trips' | 'settings'
export interface MenuItem {
  id: string
  label: string
  icon: string
  /** trip：只看目前這趟；mine：跨所有旅行 */
  group: 'trip' | 'mine'
  /** 打開頁面；沒有的話是 action */
  to?: string
  action?: MenuAction
  /** 開通 AI 才出現 */
  ai?: boolean
}

export const MENU_ITEMS: MenuItem[] = [
  { id: 'today', to: '/today', label: '今天', icon: 'fa-solid fa-sun', group: 'trip' },
  { id: 'itinerary', to: '/', label: '行程', icon: 'fa-solid fa-suitcase-rolling', group: 'trip' },
  { id: 'guides', to: '/guides', label: '攻略', icon: 'fa-solid fa-book-open', group: 'trip' },
  { id: 'accounting', to: '/accounting', label: '記帳', icon: 'fa-solid fa-calculator', group: 'trip' },
  { id: 'checklist', to: '/checklist', label: '清單', icon: 'fa-solid fa-list-check', group: 'trip' },
  { id: 'conversation', to: '/conversation', label: '會話', icon: 'fa-solid fa-comments', group: 'trip' },
  { id: 'booklet', to: '/booklet', label: '旅遊小冊', icon: 'fa-solid fa-book-bookmark', group: 'trip' },
  { id: 'recap', to: '/recap', label: '旅程回顧', icon: 'fa-solid fa-images', group: 'trip' },
  { id: 'journal', to: '/journal', label: '旅行手札', icon: 'fa-solid fa-book-open-reader', group: 'trip' },
  { id: 'ai-snap', action: 'snap', label: 'AI 拍拍', icon: 'fa-solid fa-camera', group: 'trip', ai: true },
  { id: 'takeout', to: '/takeout', label: '帶出去', icon: 'fa-solid fa-paper-plane', group: 'trip' },
  { id: 'share', to: '/share', label: '貼上分享', icon: 'fa-solid fa-share-from-square', group: 'trip' },
  { id: 'passport', to: '/passport', label: '旅行護照', icon: 'fa-solid fa-passport', group: 'mine' },
  { id: 'trips', action: 'trips', label: '我的行程', icon: 'fa-solid fa-suitcase', group: 'mine' },
  { id: 'help', to: '/help', label: '使用說明', icon: 'fa-solid fa-circle-question', group: 'mine' },
  { id: 'settings', action: 'settings', label: '設定', icon: 'fa-solid fa-gear', group: 'mine' },
]

/** 直接放在選單列上的項目 */
export const BAR = {
  phone: ['today', 'itinerary', 'guides', 'accounting'],
  tablet: ['today', 'itinerary', 'guides', 'accounting', 'checklist'],
}

/** 不在選單上、從「更多」裡的頁面再點進去的，也算在「更多」 */
const INNER_ROUTES = ['/wardrobe']

export interface MenuLayout { bar: MenuItem[]; trip: MenuItem[]; mine: MenuItem[] }

/** 選單列放哪些、「更多」的兩組各有哪些 */
export function menuLayout(barIds: string[], { ai }: { ai: boolean }): MenuLayout {
  const usable = MENU_ITEMS.filter(i => ai || !i.ai)
  const rest = usable.filter(i => !barIds.includes(i.id))
  return {
    bar: barIds.map(id => usable.find(i => i.id === id)).filter((i): i is MenuItem => !!i),
    trip: rest.filter(i => i.group === 'trip'),
    mine: rest.filter(i => i.group === 'mine'),
  }
}

/** 現在這一頁是不是在「更多」裡 */
export const inMore = (layout: MenuLayout, path: string) =>
  INNER_ROUTES.includes(path) || [...layout.trip, ...layout.mine].some(i => i.to === path)
