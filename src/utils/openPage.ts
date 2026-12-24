/** 旅途中打開 App 先看哪一頁：個人習慣，只存在這台裝置，不放進和旅伴共用的行程設定 */
export type OpenPage = 'today' | 'plan'
const KEY = 'easy_trip_open_page_v1'

export function getOpenPage(): OpenPage {
    try { return localStorage.getItem(KEY) === 'plan' ? 'plan' : 'today' } catch { return 'today' }
}

export function setOpenPage(page: OpenPage): void {
    try { localStorage.setItem(KEY, page) } catch { /* 無痕模式存不了，就用預設 */ }
}
