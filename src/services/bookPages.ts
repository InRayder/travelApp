/**
 * 口袋書裡請 Claude 做的頁。只有自己看得到，跟「我的頁面」放同一箱（docBox 'pages'），編號用 b_ 開頭。
 * 一份文件就是一頁：屬於哪趟、現在用的、還沒放進書裡的草稿。伺服器端見 api/_lib/bookPageDrafts.js
 */
import { computed } from 'vue'
import { BOOK_PAGE_ID, BOOK_PAGE_LIMITS, readBookPage, type BookPageBody } from '../../shared/bookPage'
import type { MadePageId } from '../utils/booklet'
import { bookPrefs, saveBook } from './booklet'
import { pagesBox } from './myPages'

export interface BookPageVersion { at: string; source: 'claude' | 'paste'; page: BookPageBody }
export interface BookPage { id: MadePageId; trip: string; cur: BookPageVersion | null; draft: BookPageVersion | null }

function readVersion(raw: unknown): BookPageVersion | null {
    const v = raw as Partial<BookPageVersion> | null, page = v && readBookPage(v.page).page
    return page ? { at: String(v.at || ''), source: v.source === 'paste' ? 'paste' : 'claude', page } : null
}
// 圖可能很大，內容沒變就不用重讀
const read = new Map<string, { body: string; page: BookPage | null }>()
function readOne(id: string, body: string): BookPage | null {
    const old = read.get(id)
    if (old?.body === body) return old.page
    let page: BookPage | null = null
    try {
        const d = JSON.parse(body), cur = readVersion(d.cur), draft = readVersion(d.draft)
        if (typeof d.trip === 'string' && (cur || draft)) page = { id: id as MadePageId, trip: d.trip, cur, draft }
    } catch { /* 壞掉的就不顯示 */ }
    read.set(id, { body, page })
    return page
}
const newest = (p: BookPage) => (p.draft || p.cur)!
/** 全部行程的，新的在前 */
export const allBookPages = computed(() => [...pagesBox.state.docs].flatMap(([id, body]) => (BOOK_PAGE_ID.test(id) && body ? readOne(id, body) || [] : []))
    .sort((a, b) => newest(b).at.localeCompare(newest(a).at)))
export const bookPagesOf = (trip: string) => allBookPages.value.filter(p => p.trip === trip)
const one = (id: string) => allBookPages.value.find(p => p.id === id)
const store = ({ id, ...p }: BookPage) => pagesBox.set({ [id]: JSON.stringify(p) })

/** 貼上的先存成草稿。to：要改哪一頁。內容不對會丟出原因 */
export async function addBookDraft(raw: string, trip: string, to?: string): Promise<MadePageId> {
    const { page, problem } = readBookPage(raw)
    if (!page) throw new Error(problem)
    const old = to ? one(to) : undefined
    if (to && !old) throw new Error('找不到要改的那一頁')
    if (!old && bookPagesOf(trip).length >= BOOK_PAGE_LIMITS.pages) throw new Error(`一趟最多 ${BOOK_PAGE_LIMITS.pages} 頁，先刪掉不用的`)
    if (old?.cur && JSON.stringify(old.cur.page) === JSON.stringify(page)) throw new Error('這和現在用的一模一樣')
    const id = old?.id || `b_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}` as MadePageId
    await store({ id, trip, cur: old?.cur || null, draft: { at: new Date().toISOString(), source: 'paste', page } })
    return id
}
/** 看過了，可以用。at：看的是哪一份，剛好被換掉就不算 */
export async function useBookDraft(id: string, at: string) {
    const p = one(id)
    if (!p?.draft) throw new Error('這份草稿已經不在了')
    if (p.draft.at !== at) throw new Error('草稿剛剛換成新的了，看過再放')
    await store({ ...p, cur: p.draft, draft: null })
}
/** 不要這份草稿；從來沒用過的整頁刪掉 */
export async function dropBookDraft(id: string) {
    const p = one(id)
    if (p) await (p.cur ? store({ ...p, draft: null }) : removeBookPage(id))
}
export const removeBookPage = (id: string) => pagesBox.set({ [id]: null })
export async function dropTripPages(trip: string) {
    const list = bookPagesOf(trip)
    if (list.length) await pagesBox.set(Object.fromEntries(list.map(p => [p.id, null])))
}
/** 行程上傳、取消同步會換編號：頁面和排法跟著搬 */
export async function moveTripPages(from: string, to: string) {
    const prefs = bookPrefs(from), list = bookPagesOf(from)
    if (Object.keys(prefs).length) saveBook(to, prefs)
    if (list.length) await pagesBox.set(Object.fromEntries(list.map(({ id, ...p }) => [id, JSON.stringify({ ...p, trip: to })])))
}

/** Claude 放進來、這台裝置還沒提醒過的；問過就算提醒了 */
const TOLD_KEY = 'easy_trip_book_told_v1'
export function newBookDrafts(): BookPage[] {
    let told: string[] = []
    try { told = JSON.parse(localStorage.getItem(TOLD_KEY) || '[]') } catch { /* 壞了就再提醒一次 */ }
    const key = (p: BookPage) => `${p.id}@${p.draft!.at}`, now = allBookPages.value.filter(p => p.draft?.source === 'claude')
    try { localStorage.setItem(TOLD_KEY, JSON.stringify(now.map(key))) } catch { /* 存不下就下次再提醒 */ }
    return now.filter(p => !told.includes(key(p)))
}
