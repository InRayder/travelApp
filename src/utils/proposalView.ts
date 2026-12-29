/** 聊天 App 提的修改怎麼列出來，行程（tripProposal.ts）和攻略、清單（listProposal.ts）共用 */
export interface ChangeView {
    type: 'add' | 'update' | 'remove'
    title: string
    /** 現在在第幾天；add 是要加到第幾天。不是一站的沒有，看 where */
    day: number
    /** 不是一站的才有：在哪裡 */
    where?: string
    about?: 'guide' | 'list' | 'expense' | 'pass' | 'phrase'
    /** map：新圖釘在地圖上的網址；web：查到優惠、末班車的網頁，或攻略、商品的網頁 */
    lines: { label: string; from: string; to: string; map?: string; web?: string }[]
    /** changed 之後有人改過、missing 不見了、noDay 沒有那一天了、same 已經是這樣了 */
    state: 'ok' | 'changed' | 'missing' | 'noDay' | 'same'
}

export const CATEGORY: Record<string, string> = { fun: '景點', food: '美食', shop: '購物', stay: '住宿', transport: '交通', flight: '航班' }
export const mapLink = (at: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(at)}`
