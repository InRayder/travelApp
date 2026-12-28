/**
 * 選單項目只有這一份，手機、iPad、電腦都用它，名稱和圖示才會一致。
 * 新增頁面時在這裡加一項；預設哪些放在選單列由 DEFAULT_BAR 決定，其他的進「更多」。
 * 使用者排過的順序和自訂連結在 src/services/menu.ts，怎麼排在 src/utils/menuPrefs.ts。
 */
export type MenuAction = 'snap' | 'trips' | 'settings'
export interface MenuItem {
  id: string
  label: string
  /** 名稱容易搞混的，在「更多」裡多一行小字 */
  hint?: string
  icon: string
  /** trip：只看目前這趟；mine：跨所有旅行；added：自己加的連結和頁面 */
  group: 'trip' | 'mine' | 'added'
  /** 打開頁面；沒有的話是 action */
  to?: string
  action?: MenuAction
  /** 開通 AI 才出現 */
  ai?: boolean
  /** 這趟打開祕密行動才出現 */
  secret?: boolean
  /** 自訂連結 */
  link?: MenuLink
  /** 自己加的連結和頁面的底色 */
  color?: string
  /** 排好選單之後才推出的功能 */
  isNew?: boolean
}

/** 自己加的網站 */
export interface MenuLink {
  id: string
  name: string
  /** https 網址，可以有 {城市} {國家} {日期} */
  url: string
  icon: string
  color: string
  /** 只在這趟顯示；沒有就每趟都顯示 */
  trip?: string
}

export const MENU_ITEMS: MenuItem[] = [
  { id: 'today', to: '/today', label: '今天', icon: 'fa-solid fa-sun', group: 'trip' },
  { id: 'itinerary', to: '/', label: '行程', icon: 'fa-solid fa-suitcase-rolling', group: 'trip' },
  { id: 'guides', to: '/guides', label: '攻略', icon: 'fa-solid fa-book-open', group: 'trip' },
  { id: 'accounting', to: '/accounting', label: '記帳', icon: 'fa-solid fa-calculator', group: 'trip' },
  { id: 'checklist', to: '/checklist', label: '清單', icon: 'fa-solid fa-list-check', group: 'trip' },
  { id: 'conversation', to: '/conversation', label: '會話', icon: 'fa-solid fa-comments', group: 'trip' },
  { id: 'booklet', to: '/booklet', label: '口袋書', hint: '出發前印', icon: 'fa-solid fa-book-bookmark', group: 'trip' },
  { id: 'journal', to: '/journal', label: '旅行手札', hint: '路上自己貼', icon: 'fa-solid fa-book-open-reader', group: 'trip' },
  { id: 'recap', to: '/recap', label: '旅程回顧', hint: '回來後看', icon: 'fa-solid fa-images', group: 'trip' },
  { id: 'secret', to: '/secret', label: '祕密行動', icon: 'fa-solid fa-user-secret', group: 'trip', secret: true },
  { id: 'ai-snap', action: 'snap', label: 'AI 拍拍', icon: 'fa-solid fa-camera', group: 'trip', ai: true },
  { id: 'takeout', to: '/takeout', label: '帶出去', icon: 'fa-solid fa-paper-plane', group: 'trip' },
  { id: 'share', to: '/share', label: '貼上分享', icon: 'fa-solid fa-share-from-square', group: 'trip' },
  { id: 'passport', to: '/passport', label: '旅行護照', icon: 'fa-solid fa-passport', group: 'mine' },
  { id: 'trips', action: 'trips', label: '我的行程', icon: 'fa-solid fa-suitcase', group: 'mine' },
  { id: 'pages', to: '/pages', label: '我的頁面', icon: 'fa-solid fa-puzzle-piece', group: 'mine' },
  { id: 'help', to: '/help', label: '使用說明', icon: 'fa-solid fa-circle-question', group: 'mine' },
  { id: 'settings', action: 'settings', label: '設定', icon: 'fa-solid fa-gear', group: 'mine' },
]

/** 預設放在選單列的；iPad 直向放得下 5 個，其他的在「更多」 */
export const DEFAULT_BAR = ['today', 'itinerary', 'guides', 'accounting', 'checklist']
/** 手機的預設：中間讓給阿琵，只放得下前 3 個，所以記帳排前面 */
export const DEFAULT_PHONE_BAR = ['today', 'itinerary', 'accounting', 'guides', 'checklist']
export const BAR_SIZE = { phone: 3, tablet: 5 }

/** 自訂連結可以選的圖示和底色 */
export const LINK_ICONS: { id: string; label: string }[] = [
  { id: 'link', label: '連結' }, { id: 'car', label: '車' }, { id: 'plane', label: '飛機' }, { id: 'hotel', label: '住宿' },
  { id: 'ticket', label: '票券' }, { id: 'utensils', label: '餐廳' }, { id: 'images', label: '相簿' }, { id: 'heart', label: '愛心' },
]
export const LINK_COLORS: { id: string; label: string }[] = [
  { id: '#DFE8F2', label: '藍' }, { id: '#E3ECD6', label: '綠' }, { id: '#F3E7CA', label: '黃' }, { id: '#F6E3D6', label: '橘' }, { id: '#F4DCE0', label: '粉' }, { id: '#EAE1F2', label: '紫' },
]
