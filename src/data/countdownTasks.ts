/**
 * 出發倒數的行前任務（藍圖 P8）：依距離出發的天數，提醒那個時間點該做的事。
 * 勾選後會寫進清單的「行前準備」，在清單頁也看得到。
 */
export interface CountdownTask {
    id: string
    text: string
    /** 清單裡意思一樣、寫法不同的項目（預設清單、智慧清單、範例）：勾哪一邊都算 */
    same?: string[]
    /** 從出發前第幾天開始提醒（含） */
    from: number
    /** 只對這些目的地顯示（目的地 id），不填代表全部 */
    only?: string[]
    link?: { label: string; url: string }
    /** App 裡的頁面 */
    to?: { label: string; path: string; query?: Record<string, string> }
}

/** 日本退稅（2026/11 起先付含稅價，出境時海關確認後才退）：觀光廳給旅客的問答 */
export const TAX_REFUND_URL = 'https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00023.html'

export const COUNTDOWN_TASKS: CountdownTask[] = [
    { id: 'passport', text: '檢查護照有效期（6 個月以上）', same: ['檢查護照有效期', '檢查護照效期（多半要 6 個月以上）'], from: 60 },
    { id: 'booking', text: '訂好機票與住宿', same: ['預訂機票與住宿'], from: 60 },
    { id: 'insurance', text: '買旅遊保險', same: ['購買旅遊保險', '購買旅遊不便險／海外醫療險'], from: 30 },
    { id: 'rail', text: '確認要不要買周遊券、先劃位', from: 30, only: ['jp'], to: { label: '試算', path: '/', query: { savings: '1' } } },
    { id: 'kr-etas', text: '確認 K-ETA 規定', same: ['申請 K-ETA 或確認免申請期間'], from: 30, only: ['kr'], link: { label: 'K-ETA', url: 'https://www.k-eta.go.kr/' } },
    { id: 'sim', text: '買網卡或 eSIM', same: ['購買 SIM 卡 / 漫遊', '買網卡／eSIM 或開漫遊', '網卡／eSIM'], from: 14 },
    { id: 'cash', text: '換外幣、開通海外刷卡與提款', same: ['兌換外幣 / 開通跨國提款'], from: 14 },
    { id: 'vjw', text: '填 Visit Japan Web（入境與海關）', same: ['填 Visit Japan Web（入境、海關 QR code）', '填寫 Visit Japan Web'], from: 14, only: ['jp'], link: { label: 'Visit Japan Web', url: 'https://www.vjw.digital.go.jp/' } },
    { id: 'travel-alert', text: '看外交部的旅遊警示等級', from: 14, link: { label: '旅遊警示', url: 'https://www.boca.gov.tw/sp-trwa-list-1.html' } },
    { id: 'weather', text: '看當地天氣，決定要帶的衣服', from: 7 },
    { id: 'reserve', text: '確認餐廳、門票的預約時間', from: 7 },
    { id: 'safety-tips', text: '裝日本的防災 App「Safety tips」（地震、海嘯、氣象警報，有繁體中文）', from: 7, only: ['jp'], link: { label: '觀光廳說明', url: 'https://www.mlit.go.jp/kankocho/content/001993813.pdf' } },
    { id: 'tax-refund', text: '看退稅新制：先付含稅價，回國託運行李前辦退稅', from: 7, only: ['jp'], link: { label: '觀光廳說明', url: TAX_REFUND_URL } },
    { id: 'offline', text: '下載離線地圖、存好訂房確認信', from: 3 },
    { id: 'checkin', text: '航班線上報到、選位', from: 1 },
    { id: 'charge', text: '行動電源充飽、行李秤重', from: 1 },
]

/** 現在（距離出發 daysUntil 天）要顯示的任務，最急的在前面 */
export function tasksFor(daysUntil: number, destinationId: string): CountdownTask[] {
    return COUNTDOWN_TASKS
        .filter(t => daysUntil <= t.from && (!t.only || t.only.includes(destinationId)))
        .sort((a, b) => a.from - b.from)
}

const key = (t: string) => t.replace(/\s/g, '')
const taskKeys = COUNTDOWN_TASKS.map(t => new Set([t.text, ...(t.same || [])].map(key)))

/** 「行前準備」裡的兩個項目是不是同一件事（字一樣，或是同一個倒數任務的不同寫法） */
export function samePreTripTask(a: string, b: string): boolean {
    const x = key(a), y = key(b)
    return x === y || taskKeys.some(k => k.has(x) && k.has(y))
}
