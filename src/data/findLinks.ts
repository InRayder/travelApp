import type { QuickAction } from '../utils/quickPrefs'

/**
 * 「找東西」找到使用說明裡的某一項時，可以直接打開哪裡（key 是 helpContent 的 id）。
 * 沒列在這裡的，點了就打開那一項的使用說明。名稱和搜尋關鍵字都用 helpContent 的，不用再寫一份。
 */
export type FindAct = 'taxi' | 'food' | 'park' | 'receipt' | 'menu' | 'ai' | 'orders' | 'list' | 'tour' | 'trips'
export interface FindLink {
  icon: string
  /** 說明的標題太長時，清單上改寫這個 */
  label?: string
  /** 打開的頁面，可以帶參數 */
  to?: string
  /** 任何頁面都叫得出來的視窗 */
  act?: FindAct
  /** 手機：跟阿琵的快速動作一樣直接做；iPad、電腦改走 to */
  quick?: QuickAction['id']
  /** 開通 AI 才能用；沒開通就打開說明 */
  ai?: boolean
}

const page = (to: string, icon: string, ids: string[]) => ids.map(id => [id, { to, icon }] as const)

export const FIND_LINKS: Record<string, FindLink> = {
  ...Object.fromEntries([
    ...page('/accounting', 'fa-solid fa-calculator', ['tax-refund-list', 'expense-stats', 'budget', 'settle', 'pay-accounts']),
    ...page('/takeout', 'fa-solid fa-paper-plane', ['calendar-feed', 'day-wallpaper', 'wallpaper-daily', 'trip-link', 'line-share', 'day-route']),
    ...page('/recommend', 'fa-solid fa-gift', ['share-film']),
    ...page('/checklist', 'fa-solid fa-list-check', ['checklist-template', 'checklist-owner']),
    ...page('/conversation', 'fa-solid fa-comments', ['phrases', 'translate']),
    ...page('/guides', 'fa-solid fa-book-open', ['guide-past', 'votes']),
    ...page('/recap', 'fa-solid fa-images', ['recap-cards']),
    ...page('/passport', 'fa-solid fa-passport', ['year-recap']),
    ...page('/booklet', 'fa-solid fa-book-bookmark', ['booklet-pocket', 'booklet-board', 'booklet-make']),
    ...page('/pages', 'fa-solid fa-puzzle-piece', ['pages-make', 'pages-share']),
  ]),
  'guide-import': { icon: 'fa-solid fa-book-open', to: '/guides', ai: true },
  'pool-plan': { icon: 'fa-solid fa-book-open', to: '/guides', ai: true },
  'recap-ai': { icon: 'fa-solid fa-images', to: '/recap', ai: true },
  'app-tour': { icon: 'fa-solid fa-flag', act: 'tour' },
  'my-trips': { icon: 'fa-solid fa-suitcase', act: 'trips' },
  'plan-steps': { icon: 'fa-solid fa-suitcase', label: '新增行程', act: 'trips' },
  'plan-copy': { icon: 'fa-solid fa-suitcase', act: 'trips' },
  meet: { icon: 'fa-solid fa-flag', quick: 'meet', to: '/today' },
  lot: { icon: 'fa-solid fa-dice', quick: 'lot', to: '/today' },
  parked: { icon: 'fa-solid fa-square-parking', act: 'park' },
  'today-last-train': { icon: 'fa-solid fa-train-subway', label: '末班車', quick: 'train', to: '/today' },
  'bedside-clock': { icon: 'fa-solid fa-bed', to: '/today?bedside=1' },
  diary: { icon: 'fa-solid fa-feather', quick: 'diary', to: '/today' },
  replan: { icon: 'fa-solid fa-arrows-rotate', label: '計畫有變：AI 現場重排', quick: 'replan', to: '/today', ai: true },
  'trip-check': { icon: 'fa-solid fa-stethoscope', to: '/?check=1' },
  'pass-calc': { icon: 'fa-solid fa-ticket', label: '省錢：周遊券划不划算', to: '/?savings=1' },
  deals: { icon: 'fa-solid fa-ticket', label: '省錢：找優惠', to: '/?savings=1' },
  'share-in': { icon: 'fa-solid fa-share-from-square', label: '放進來', to: '/share' },
  'my-cards': { icon: 'fa-solid fa-credit-card', label: '省錢：刷哪張卡', to: '/?savings=1' },
  booking: { icon: 'fa-solid fa-calendar-check', label: '預訂總表', to: '/?bookings=all' },
  'order-import': { icon: 'fa-solid fa-file-import', label: '匯入訂單', act: 'orders' },
  tickets: { icon: 'fa-solid fa-qrcode', label: '票夾：門票、訂房、登機證', quick: 'ticket', to: '/?bookings=all' },
  backup: { icon: 'fa-solid fa-umbrella-beach', label: '行程備案', to: '/?backups=1' },
  'plan-import': { icon: 'fa-solid fa-map-location-dot', act: 'list' },
  'ai-assistant': { icon: 'fa-solid fa-wand-magic-sparkles', act: 'ai', ai: true },
  expense: { icon: 'fa-solid fa-calculator', quick: 'expense', to: '/accounting?add=1' },
  'snap-receipt': { icon: 'fa-solid fa-camera', act: 'receipt', ai: true },
  'snap-menu': { icon: 'fa-solid fa-language', act: 'menu', ai: true },
  vjw: { icon: 'fa-solid fa-plane-arrival', to: '/vjw' },
  'taxi-card': { icon: 'fa-solid fa-taxi', act: 'taxi' },
  'food-card': { icon: 'fa-solid fa-utensils', act: 'food' },
  'passport-collection': { icon: 'fa-solid fa-passport', to: '/passport?tab=collect' },
  'passport-stamps': { icon: 'fa-solid fa-stamp', to: '/passport?tab=stamps' },
  'wardrobe-dress': { icon: 'fa-solid fa-shirt', label: '阿琵的衣櫃', to: '/wardrobe' },
}
