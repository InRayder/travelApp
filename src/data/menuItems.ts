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
  group: MenuGroup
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

/** 「更多」照什麼時候用來分。順序就是畫面上的順序 */
export type MenuGroup = 'out' | 'io' | 'keep' | 'added' | 'manage'
export const MENU_GROUPS: { id: MenuGroup; title: string; note?: string }[] = [
  { id: 'out', title: '出門用' },
  { id: 'io', title: '放進來、帶出去' },
  { id: 'keep', title: '留作紀念', note: '護照和衣櫃是所有旅行一起看' },
  { id: 'added', title: '我加的', note: '連結會開新分頁' },
  { id: 'manage', title: '管理' },
]

export const MENU_ITEMS: MenuItem[] = [
  { id: 'today', to: '/today', label: '今天', icon: 'fa-solid fa-sun', group: 'out' },
  { id: 'itinerary', to: '/', label: '行程', icon: 'fa-solid fa-suitcase-rolling', group: 'out' },
  { id: 'guides', to: '/guides', label: '攻略', icon: 'fa-solid fa-book-open', group: 'out' },
  { id: 'accounting', to: '/accounting', label: '記帳', icon: 'fa-solid fa-calculator', group: 'out' },
  { id: 'checklist', to: '/checklist', label: '清單', icon: 'fa-solid fa-list-check', group: 'out' },
  { id: 'conversation', to: '/conversation', label: '會話', icon: 'fa-solid fa-comments', group: 'out' },
  { id: 'ai-snap', action: 'snap', label: 'AI 拍拍', icon: 'fa-solid fa-camera', group: 'out', ai: true },
  { id: 'secret', to: '/secret', label: '祕密行動', icon: 'fa-solid fa-user-secret', group: 'out', secret: true },
  { id: 'booklet', to: '/booklet', label: '口袋書', hint: '出發前印', icon: 'fa-solid fa-book-bookmark', group: 'out' },
  { id: 'share', to: '/share', label: '放進來', icon: 'fa-solid fa-share-from-square', group: 'io' },
  { id: 'takeout', to: '/takeout', label: '帶出去', icon: 'fa-solid fa-paper-plane', group: 'io' },
  { id: 'recommend', to: '/recommend', label: '推薦給朋友', hint: '傳介紹影片', icon: 'fa-solid fa-gift', group: 'io' },
  { id: 'journal', to: '/journal', label: '旅行手札', hint: '路上自己貼', icon: 'fa-solid fa-book-open-reader', group: 'keep' },
  { id: 'recap', to: '/recap', label: '旅程回顧', hint: '回來後看', icon: 'fa-solid fa-images', group: 'keep' },
  { id: 'passport', to: '/passport', label: '旅行護照', icon: 'fa-solid fa-passport', group: 'keep' },
  { id: 'wardrobe', to: '/wardrobe', label: '阿琵的衣櫃', icon: 'fa-solid fa-shirt', group: 'keep' },
  { id: 'trips', action: 'trips', label: '我的行程', icon: 'fa-solid fa-suitcase', group: 'manage' },
  { id: 'pages', to: '/pages', label: '我的頁面', icon: 'fa-solid fa-puzzle-piece', group: 'manage' },
  { id: 'help', to: '/help', label: '使用說明', icon: 'fa-solid fa-circle-question', group: 'manage' },
  { id: 'settings', action: 'settings', label: '設定', icon: 'fa-solid fa-gear', group: 'manage' },
]

/**
 * 預設放在選單列的：手機放得下前 3 個（中間是阿琵），iPad 直向 5 個，其他的在「更多」。
 * 每種裝置都用同一份，在電腦排選單時，手機才不會跟著變。
 */
export const DEFAULT_BAR = ['today', 'itinerary', 'accounting', 'guides', 'checklist']
export const BAR_SIZE = { phone: 3, tablet: 5 }

/** 自訂連結可以選的圖示和底色 */
export const LINK_ICONS: { id: string; label: string }[] = [
  { id: 'link', label: '連結' }, { id: 'car', label: '車' }, { id: 'plane', label: '飛機' }, { id: 'hotel', label: '住宿' },
  { id: 'ticket', label: '票券' }, { id: 'utensils', label: '餐廳' }, { id: 'images', label: '相簿' }, { id: 'heart', label: '愛心' },
]
export const LINK_COLORS: { id: string; label: string }[] = [
  { id: '#DFE8F2', label: '藍' }, { id: '#E3ECD6', label: '綠' }, { id: '#F3E7CA', label: '黃' }, { id: '#F6E3D6', label: '橘' }, { id: '#F4DCE0', label: '粉' }, { id: '#EAE1F2', label: '紫' },
]
