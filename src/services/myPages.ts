/**
 * 我的頁面：請 Claude 做好、貼進來的小網頁。只有自己看得到，存在 docBox（IndexedDB＋帳號）；分享給旅伴見 pageShares.ts，用連結給朋友見 pageLinks.ts。
 * 每一頁拆成幾份：
 * - p_xxx：名稱、圖示、同意給哪些資料、現在用哪一版、前 3 版、還沒啟用的草稿
 * - p_xxx.<指紋>：一版的程式碼，不會再改
 * - p_xxx.data：頁面自己存的東西，和程式分開，之後分享頁面才不會帶出個人紀錄
 */
import { computed, watch } from 'vue'
import { docBox } from './docBox'
import type { Joined } from './pageTogether'
import { useAuthStore } from '../stores/auth'
import { byteLength, PAGE_COLORS, PAGE_DATA, PAGE_FORMAT, PAGE_ICONS, PAGE_LIMITS, pageProblem, readManifest, unwrapPage, type PageDataId, type PageManifest } from '../../shared/pageSpec'

/** 一版。source 是哪裡來的：自己貼的、Claude 放的、旅伴或朋友分享的 */
export interface PageVersion extends PageManifest { format: number; hash: string; at: string; size: number; source: 'paste' | 'claude' | 'share' }
/** 從哪趟、哪位旅伴的哪一頁拿來的（用連結拿的 trip 是 LINK_TRIP）；hash 是最後看過的那一版 */
export interface PageFrom { trip: string; id: string; uid: string; by: string; hash: string; /** 一起記的話，共用的是哪一份 */ room?: string }
export interface MyPage {
    id: string
    name: string
    icon: string
    color: string
    /** 停用的不會出現在選單，內容和紀錄都留著 */
    on: boolean
    /** 同意給它看的資料 */
    allow: PageDataId[]
    cur: PageVersion | null
    old: PageVersion[]
    draft: PageVersion | null
    from?: PageFrom
    /** 正在和旅伴一起記；只有打開那一趟時用共用的紀錄 */
    joined?: Joined
}

const box = docBox('pages')
/** 口袋書的頁（編號 b_ 開頭，見 bookPages.ts）、劇本（s_）、自己加的會話句（c_，見 phraseSync.ts）也放這一箱，不用另外開一種權限規則 */
export const pagesBox = box
export const pagesState = box.state
export const syncPages = box.sync
export const deleteMyPages = box.forget

/** 用連結拿來的（pageLinks.ts），不屬於哪一趟 */
export const LINK_TRIP = 'link'
export const PAGE_ID = /^p_[a-z0-9]{6,20}$/
const DATA_IDS = PAGE_DATA.map(d => d.id)
const str = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : ''
const pick = <T extends string>(v: unknown, list: readonly T[]) => list.includes(v as T) ? v as T : list[0]
const keys = (v: unknown) => DATA_IDS.filter(id => Array.isArray(v) && v.includes(id))

export function cleanVersion(raw: unknown): PageVersion | null {
    const v = raw as Partial<PageVersion> | null
    if (!v || typeof v !== 'object' || !/^[a-f0-9]{32}$/.test(String(v.hash))) return null
    return {
        format: Number(v.format) || PAGE_FORMAT, hash: v.hash!, at: str(v.at, 40), size: Number(v.size) || 0, source: v.source === 'claude' || v.source === 'share' ? v.source : 'paste',
        name: str(v.name, PAGE_LIMITS.name) || '我的頁面', desc: str(v.desc, PAGE_LIMITS.desc), icon: pick(v.icon, PAGE_ICONS), color: pick(v.color, PAGE_COLORS), needs: keys(v.needs),
        ...(v.together === true ? { together: true } : {}),
    }
}
export const ROOM_ID = /^r[a-z0-9]{10,30}$/
function cleanJoined(raw: unknown): Joined | undefined {
    const j = raw as Partial<Joined> | null
    return j && typeof j === 'object' && j.trip && PAGE_ID.test(String(j.id)) && ROOM_ID.test(String(j.room)) ? { trip: str(j.trip, 80), id: j.id!, room: j.room! } : undefined
}
function cleanFrom(raw: unknown): PageFrom | undefined {
    const f = raw as Partial<PageFrom> | null
    if (!f || typeof f !== 'object' || !f.trip || !f.uid || !PAGE_ID.test(String(f.id))) return undefined
    return { trip: str(f.trip, 80), id: f.id!, uid: str(f.uid, 128), by: str(f.by, 40), hash: str(f.hash, 32), ...(ROOM_ID.test(String(f.room)) ? { room: f.room } : {}) }
}
function readPage(id: string, body: string): MyPage | null {
    try {
        const p = JSON.parse(body) as Partial<MyPage>, cur = cleanVersion(p.cur), draft = cleanVersion(p.draft)
        if (!cur && !draft) return null
        const from = cleanFrom(p.from), joined = cleanJoined(p.joined)
        return {
            id, name: str(p.name, PAGE_LIMITS.name) || (cur || draft)!.name, icon: pick(p.icon, PAGE_ICONS), color: pick(p.color, PAGE_COLORS),
            on: !!p.on && !!cur, allow: keys(p.allow), cur, draft, old: (Array.isArray(p.old) ? p.old : []).flatMap(v => cleanVersion(v) || []).slice(0, PAGE_LIMITS.old),
            ...(from ? { from } : {}), ...(joined ? { joined } : {}),
        }
    } catch { return null }
}

/** 全部的頁面，新的在前面 */
export const myPages = computed<MyPage[]>(() => [...box.state.docs].flatMap(([id, body]) => PAGE_ID.test(id) ? readPage(id, body) || [] : [])
    .sort((a, b) => (b.draft || b.cur)!.at.localeCompare((a.draft || a.cur)!.at)))
export const pageOf = (id: string) => myPages.value.find(p => p.id === id)
/** 會出現在選單的 */
export const activePages = computed(() => myPages.value.filter(p => p.on))

/** Claude 放進來、這台裝置還沒提醒過的草稿；問過就算提醒了 */
const TOLD_KEY = 'easy_trip_page_told_v1'
export function newDrafts(): MyPage[] {
    let told: string[] = []
    try { told = JSON.parse(localStorage.getItem(TOLD_KEY) || '[]') } catch { /* 壞了就再提醒一次 */ }
    const now = myPages.value.filter(p => p.draft?.source === 'claude')
    try { localStorage.setItem(TOLD_KEY, JSON.stringify(now.map(p => p.draft!.hash))) } catch { /* 存不下就下次再提醒 */ }
    return now.filter(p => !told.includes(p.draft!.hash))
}

const codeId = (id: string, hash: string) => `${id}.${hash}`
const dataId = (id: string) => `${id}.data`
const metaOf = ({ id: _id, ...p }: MyPage) => JSON.stringify(p)
export async function fingerprint(html: string) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(html))
    return [...new Uint8Array(d)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('')
}
/** 存頁面，並清掉已經沒有版本在用的程式碼 */
function save(p: MyPage, more: Record<string, string> = {}) {
    const used = new Set([p.cur, p.draft, ...p.old].flatMap(v => v ? codeId(p.id, v.hash) : []))
    const stale = [...box.state.docs.keys()].filter(id => id.startsWith(`${p.id}.`) && id !== dataId(p.id) && !used.has(id))
    return box.set({ ...Object.fromEntries(stale.map(id => [id, null])), ...more, [p.id]: metaOf(p) })
}

/** 貼上的程式碼先存成草稿，看過才啟用。to：要更新哪一頁；沒給就是新的一頁。回傳頁面 id */
export async function addDraft(raw: string, to?: string, source: PageVersion['source'] = 'paste', shared?: { from: PageFrom; look: Pick<MyPage, 'name' | 'icon' | 'color'> }): Promise<string> {
    const html = unwrapPage(raw), problem = pageProblem(html)
    if (problem) throw new Error(problem)
    const old = to ? pageOf(to) : undefined
    if (to && !old) throw new Error('找不到要更新的那一頁')
    if (!old && myPages.value.length >= PAGE_LIMITS.pages) throw new Error(`最多 ${PAGE_LIMITS.pages} 頁，先刪掉不用的`)
    const hash = await fingerprint(html)
    if (old?.cur?.hash === hash) throw new Error('這和現在用的版本一模一樣')
    const m = readManifest(html), draft: PageVersion = { ...m, format: PAGE_FORMAT, hash, at: new Date().toISOString(), size: byteLength(html), source }
    const id = old?.id || `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`
    const look = shared?.look || { name: m.name, icon: m.icon, color: m.color }, from = shared ? { from: shared.from } : {}
    const page: MyPage = old ? { ...old, draft, ...(old.cur ? {} : look), ...from } : { id, ...look, on: false, allow: [], cur: null, old: [], draft, ...from }
    await save(page, { [codeId(id, hash)]: html })
    return id
}

/** 啟用草稿：原本那版留著，可以退回。hash：使用者看過的是哪一份，剛好被換掉就不啟用 */
export async function enableDraft(id: string, o: { name: string; icon: string; color: string; allow: PageDataId[]; hash?: string }) {
    const p = pageOf(id)
    if (!p?.draft) return
    if (o.hash && o.hash !== p.draft.hash) throw new Error('草稿剛剛換成新的了，看過再啟用')
    const old = [p.cur, ...p.old].flatMap(v => v && v.hash !== p.draft!.hash ? v : []).slice(0, PAGE_LIMITS.old)
    // 旅伴分享、一起記的：啟用就是加入
    const f = p.from, joined = p.draft.source === 'share' && p.draft.together && f?.room ? { trip: f.trip, id: f.id, room: f.room } : p.joined
    await save({ ...p, joined, name: o.name.trim().slice(0, PAGE_LIMITS.name) || p.draft.name, icon: o.icon, color: o.color, allow: o.allow.filter(k => p.draft!.needs.includes(k)), on: true, cur: p.draft, old, draft: null })
}
/** 不要這份草稿；從來沒啟用過的整頁刪掉 */
export async function dropDraft(id: string) {
    const p = pageOf(id)
    if (p) await (p.cur ? save({ ...p, draft: null }) : removePage(id))
}
/** 加入、離開一起記 */
export async function setJoined(id: string, joined?: Joined) {
    const p = pageOf(id)
    if (p) await save({ ...p, joined })
}
/** 旅伴分享的這一版已經看過了，不用再提醒 */
export async function markSeen(id: string, from: PageFrom) {
    const p = pageOf(id)
    if (p) await save({ ...p, from })
}
/** 退回以前的版本；那一版沒要過的資料不會因此拿得到 */
export async function restoreVersion(id: string, hash: string) {
    const p = pageOf(id), v = p?.old.find(x => x.hash === hash)
    if (p?.cur && v) await save({ ...p, cur: v, allow: p.allow.filter(k => v.needs.includes(k)), old: [p.cur, ...p.old.filter(x => x.hash !== hash)].slice(0, PAGE_LIMITS.old) })
}
export async function changePage(id: string, o: Partial<Pick<MyPage, 'on' | 'allow' | 'name' | 'icon' | 'color'>>) {
    const p = pageOf(id)
    if (p) await save({ ...p, ...o, name: (o.name ?? p.name).trim().slice(0, PAGE_LIMITS.name) || p.name })
}
export async function removePage(id: string) {
    const ids = [...box.state.docs.keys()].filter(k => k === id || k.startsWith(`${id}.`))
    await box.set(Object.fromEntries(ids.map(k => [k, null])))
}

/** 一版的程式碼；和指紋對不上就不給 */
export async function pageCode(id: string, hash: string): Promise<string> {
    const html = box.state.docs.get(codeId(id, hash)) || ''
    return html && await fingerprint(html) === hash ? html : ''
}
export function pageStored(id: string): unknown {
    try { return JSON.parse(box.state.docs.get(dataId(id)) || 'null') } catch { return null }
}
/** body 是已經轉好、量過大小的 JSON */
export const storePageData = (id: string, body: string) => box.set({ [dataId(id)]: body })
export const clearPageData = (id: string) => box.set({ [dataId(id)]: null })

// ---- 上次卡住 ----
/** 打開頁面時記一筆，正常離開才消掉。還在就代表上次卡住了 */
const OPEN_KEY = 'easy_trip_page_open_v1'
export const markOpen = (id: string) => { try { localStorage.setItem(OPEN_KEY, id) } catch { /* 存不下就少了這個保護，頁面照開 */ } }
export const markClosed = () => localStorage.removeItem(OPEN_KEY)
export const wasStuck = (id: string) => localStorage.getItem(OPEN_KEY) === id

/** App.vue 呼叫一次 */
export function startPages() {
    const auth = useAuthStore()
    watch(() => auth.user?.uid || '', uid => { void box.setUser(uid) }, { immediate: true })
}
