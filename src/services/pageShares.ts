/**
 * 把「我的頁面」分享給這趟的旅伴。每個人拿到自己的一份，各記各的，互相看不到。
 *   trips/{tripId}/pages/{pageId}     名稱、圖示、要看哪些資料、指紋（大家打開行程就會讀，要小）
 *   trips/{tripId}/pageCode/{pageId}  程式碼（按「看看」才讀）
 * 頁面自己記的東西（myPages.ts 的 .data）不會放上去。拿到的人一律先變成草稿，看過、同意資料才啟用。
 */
import { computed, reactive, watch } from 'vue'
import { getFirebase } from './firebase'
import { addDraft, cleanVersion, fingerprint, markSeen, myPages, PAGE_ID, pageCode, pagesState, type MyPage, type PageVersion } from './myPages'
import { getCloudUser, syncState } from './cloudSync'
import { myCommentName, voterName } from './ideaPool'
import { useAuthStore } from '../stores/auth'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'

/** 一趟最多分享幾頁 */
export const MAX_SHARES = 10

/** id 是分享的人那邊的頁面 id；by 是分享當時的名字，人退出後還看得到 */
export interface PageShare extends PageVersion { id: string; uid: string; by: string }

export const pageShares = reactive({ tripId: '', list: [] as PageShare[], ready: false })

export function readShare(id: string, d: Record<string, unknown>): PageShare | null {
    const v = PAGE_ID.test(id) && typeof d.uid === 'string' ? cleanVersion({ ...d, source: 'share' }) : null
    return v && { ...v, id, uid: d.uid as string, by: typeof d.by === 'string' ? d.by.slice(0, 40) : '' }
}

const me = () => getCloudUser()?.uid || ''
export const sharerName = (s: { uid: string; by: string }) => { const n = voterName(s.uid); return n === '旅伴' ? s.by || n : n }
/** 我分享出去的那一份 */
export const shareOfMine = (pageId: string) => pageShares.list.find(s => s.id === pageId && s.uid === me())
/** 從這個分享拿來的那一頁 */
export const takenFrom = (s: PageShare) => myPages.value.find(p => p.from?.id === s.id && p.from.uid === s.uid && p.from.trip === pageShares.tripId)
/** 拿了以後，對方又出新版 */
export const shareUpdate = (p: MyPage) => p.from?.trip === pageShares.tripId ? pageShares.list.find(s => s.id === p.from!.id && s.uid === p.from!.uid && s.hash !== p.from!.hash) : undefined
/** 列在「旅伴分享的」：別人的，加上自己分享過、但原本那頁已經刪掉的（才收得回來） */
export const listedShares = computed(() => pageShares.list.filter(s => s.uid !== me() || (pagesState.loaded && pagesState.backup !== 'busy' && !myPages.value.some(p => p.id === s.id))))
/** 這趟有別的旅伴、沒有封存，才有得分享 */
export const canShare = computed(() => pageShares.ready && syncState.tripId === pageShares.tripId && syncState.members.length > 1 && !useTripStore().isArchived)
export const canWithdraw = (s: PageShare) => s.uid === me() || useTripListStore().trips.find(t => t.id === pageShares.tripId)?.role === 'owner'

function explain(e: unknown, what: string): Error {
    console.warn('[pageShares]', what, e)
    const code = String((e as { code?: string })?.code || '')
    if (code.includes('permission-denied')) return new Error(`${what}，你可能已經不在這趟行程，或管理者還沒更新資料庫規則`)
    return new Error(`${what}，連上網路後再試一次`)
}

/** 分享，或把旅伴那邊的換成我現在用的版本 */
export async function sharePage(page: MyPage) {
    const user = getCloudUser(), tripId = pageShares.tripId, cur = page.cur
    if (!user || !canShare.value || !cur) throw new Error('這趟現在不能分享')
    if (!shareOfMine(page.id) && pageShares.list.length >= MAX_SHARES) throw new Error(`一趟最多分享 ${MAX_SHARES} 頁，先收回不用的`)
    const body = await pageCode(page.id, cur.hash)
    if (!body) throw new Error('這一頁的內容不完整，先換回以前的版本或重新貼上')
    try {
        const { db } = await getFirebase()
        const { doc, runTransaction } = await import('firebase/firestore')
        // 用交易：沒網路時直接失敗，不會先排隊、之後才突然分享出去
        await runTransaction(db, async tx => {
            tx.set(doc(db, 'trips', tripId, 'pages', page.id), {
                v: 1, uid: user.uid, by: myCommentName().slice(0, 40), name: page.name, desc: cur.desc, icon: page.icon, color: page.color,
                needs: [...cur.needs], format: cur.format, hash: cur.hash, size: cur.size, at: new Date().toISOString(),
            })
            tx.set(doc(db, 'trips', tripId, 'pageCode', page.id), { v: 1, uid: user.uid, hash: cur.hash, body })
        })
    } catch (e) { throw explain(e, '沒有分享出去') }
}

/** 收回：還沒拿的人看不到了；已經啟用的留著自己那份 */
export async function withdrawShare(s: PageShare) {
    const tripId = pageShares.tripId
    try {
        const { db } = await getFirebase()
        const { doc, runTransaction } = await import('firebase/firestore')
        await runTransaction(db, async tx => {
            tx.delete(doc(db, 'trips', tripId, 'pageCode', s.id))
            tx.delete(doc(db, 'trips', tripId, 'pages', s.id))
        })
    } catch (e) { throw explain(e, '沒有收回') }
}

/** 拿來看看：變成自己的草稿，回傳頁面 id。已經有的就是更新那一頁 */
export async function takeShare(s: PageShare): Promise<string> {
    const from = { trip: pageShares.tripId, id: s.id, uid: s.uid, by: sharerName(s).slice(0, 40), hash: s.hash }, mine = takenFrom(s)
    if (mine?.cur?.hash === s.hash) { await markSeen(mine.id, from); return mine.id }
    let body: unknown
    try {
        const { db } = await getFirebase()
        const { doc, getDoc } = await import('firebase/firestore')
        body = (await getDoc(doc(db, 'trips', from.trip, 'pageCode', s.id))).data()?.body
    } catch (e) { throw explain(e, '沒有拿到這一頁') }
    if (typeof body !== 'string' || await fingerprint(body) !== s.hash) throw new Error('旅伴可能剛換了版本或收回了，等一下再試')
    return addDraft(body, mine?.id, 'share', { from, look: { name: s.name, icon: s.icon, color: s.color } })
}

// ---- 有新的分享時說一聲，同一份只說一次 ----
const TOLD_KEY = 'easy_trip_share_told_v1:'
export function newShares(): PageShare[] {
    const key = TOLD_KEY + pageShares.tripId
    let told: string[] = []
    try { told = JSON.parse(localStorage.getItem(key) || '[]') } catch { /* 壞了就再說一次 */ }
    const now = pageShares.list.filter(s => s.uid !== me()), tag = (s: PageShare) => `${s.id}@${s.hash}`
    try { localStorage.setItem(key, JSON.stringify(now.map(tag))) } catch { /* 存不下就下次再說 */ }
    return now.filter(s => !told.includes(tag(s)) && takenFrom(s)?.from?.hash !== s.hash)
}

let stop: (() => void) | undefined
/** App.vue 呼叫一次。onNew：旅伴分享了新的頁面或新版 */
export function startPageShares(onNew: (list: PageShare[]) => void) {
    const list = useTripListStore(), auth = useAuthStore()
    watch(() => [list.activeTripId, !!list.activeTrip?.cloud, auth.user?.uid || ''] as const, async ([tripId, cloud, uid]) => {
        stop?.()
        stop = undefined
        Object.assign(pageShares, { tripId, list: [], ready: false })
        if (!tripId || !cloud || !uid) return
        let on = true, off = () => {}
        stop = () => { on = false; off() }
        try {
            const { db } = await getFirebase()
            const { collection, onSnapshot } = await import('firebase/firestore')
            if (!on) return
            off = onSnapshot(collection(db, 'trips', tripId, 'pages'), snap => {
                pageShares.list = snap.docs.flatMap(d => readShare(d.id, d.data()) || []).sort((a, b) => b.at.localeCompare(a.at))
                pageShares.ready = true
            }, e => {
                // 規則還沒更新時讀不到，就當沒有這個功能
                console.warn('[pageShares] 讀取失敗', e)
                Object.assign(pageShares, { list: [], ready: false })
            })
        } catch (e) { console.warn('[pageShares]', e) }
    }, { immediate: true })
    // 自己的頁面讀好了才知道哪些已經拿過
    watch(() => pageShares.ready && pagesState.loaded && pagesState.backup !== 'busy' && pageShares.list, l => { if (l) { const fresh = newShares(); if (fresh.length) onNew(fresh) } })
}
