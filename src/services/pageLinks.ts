/**
 * 用連結把「我的頁面」給不在同一趟的朋友。24 小時失效，可以提早收回；朋友拿到的是自己的一份。
 *   pageLinks/{code}            名稱、圖示、要看哪些資料、誰分享的、到期時間
 *   pageLinks/{code}/code/body  程式碼（按「看看」才讀）
 * code 是 24 碼亂數，有連結、有登入、還沒過期才讀得到（firestore.rules）。頁面自己記的東西不會放上去。
 */
import { reactive } from 'vue'
import { getCloudUser } from './cloudSync'
import { getFirebase } from './firebase'
import { addDraft, cleanVersion, fingerprint, LINK_TRIP, myPages, PAGE_ID, pageCode, type MyPage, type PageVersion } from './myPages'
import { payProfile } from './payProfile'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import { accountWords, findPrivate, tripWords, type PrivateHit } from '../utils/pagePrivacy'

export const LINK_PARAM = 'page'
export const LINK_HOURS = 24
const HOUR = 3600000
const CODE = /^[a-z0-9]{24}$/

export interface PageLink extends PageVersion { code: string; /** 分享的人那邊的頁面 id */ page: string; uid: string; by: string; expires: number }

export function readLink(code: string, d: Record<string, unknown> | undefined): PageLink | null {
    const v = d && CODE.test(code) && PAGE_ID.test(String(d.page)) && typeof d.uid === 'string' ? cleanVersion({ ...d, source: 'share' }) : null
    const until = (d?.expiresAt as { toMillis?: () => number } | undefined)?.toMillis?.() || 0
    return v && { ...v, code, page: String(d!.page), uid: String(d!.uid), by: typeof d!.by === 'string' ? d!.by.slice(0, 40) : '', expires: until }
}
/** openExternalBrowser 是 LINE 認得的參數：直接用手機的瀏覽器開，LINE 裡面的瀏覽器不能用 Google 登入 */
export const linkUrl = (code: string) => `${location.origin}/?${LINK_PARAM}=${code}&openExternalBrowser=1`
export const hoursLeft = (l: PageLink, now = Date.now()) => Math.max(1, Math.ceil((l.expires - now) / HOUR))

function explain(e: unknown, what: string): Error {
    console.warn('[pageLinks]', what, e)
    if (String((e as { code?: string })?.code || '').includes('permission-denied')) return new Error(`${what}，管理者可能還沒更新資料庫規則`)
    return new Error(`${what}，連上網路後再試一次`)
}
const newCode = () => {
    // 256 除以 36 不整除，超過 252 的重抽，每個字的機會才一樣
    let s = ''
    while (s.length < 24) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 252 && s.length < 24) s += (b % 36).toString(36)
    return s
}

// ---- 分享的人 ----
/** 我做的、還沒過期的連結。一頁一個 */
export const pageLinks = reactive({ uid: '', ready: false, list: [] as PageLink[] })
export const linkOf = (pageId: string) => pageLinks.uid === getCloudUser()?.uid ? pageLinks.list.find(l => l.page === pageId && l.expires > Date.now()) : undefined

async function removeLinks(codes: string[]) {
    const { db } = await getFirebase()
    const { doc, runTransaction } = await import('firebase/firestore')
    // 用交易：沒網路時直接失敗，不會以為已經收回了
    await runTransaction(db, async tx => {
        for (const c of codes) {
            tx.delete(doc(db, 'pageLinks', c, 'code', 'body'))
            tx.delete(doc(db, 'pageLinks', c))
        }
    })
    pageLinks.list = pageLinks.list.filter(l => !codes.includes(l.code))
}
async function fetchMine(uid: string) {
    const { db } = await getFirebase()
    const { collection, getDocsFromServer, query, where } = await import('firebase/firestore')
    return (await getDocsFromServer(query(collection(db, 'pageLinks'), where('uid', '==', uid)))).docs.map(d => ({ code: d.id, link: readLink(d.id, d.data()) }))
}
/** 讀我做過的連結，順便清掉過期的 */
export async function loadLinks() {
    const uid = getCloudUser()?.uid
    if (!uid) return
    try {
        const all = await fetchMine(uid), dead = all.filter(x => !x.link || x.link.expires <= Date.now()).map(x => x.code)
        if (getCloudUser()?.uid !== uid) return
        Object.assign(pageLinks, { uid, ready: true, list: all.flatMap(x => x.link || []).filter(l => l.expires > Date.now()) })
        if (dead.length) await removeLinks(dead)
    } catch (e) { console.warn('[pageLinks] 讀不到做過的連結', e) }
}

/** 頁面裡有沒有寫進手機裡行程的內容、名字、電話…（只在手機上比對） */
export async function checkPage(page: MyPage): Promise<PrivateHit[]> {
    const body = await pageCode(page.id, page.cur!.hash)
    const words = useTripListStore().trips.flatMap(t => { try { return tripWords(JSON.parse(localStorage.getItem(getTripStorageKey(t.id)) || '{}')) } catch { return [] } })
    return findPrivate(`${page.name}\n${page.cur!.desc}\n${body}`, [...accountWords(getCloudUser() || {}, payProfile.accounts), ...words])
}

/** 做一個 24 小時的連結；這一頁原本的連結同時失效 */
export async function createLink(page: MyPage): Promise<PageLink> {
    const user = getCloudUser(), cur = page.cur
    if (!user || !cur) throw new Error('要先登入才能做連結')
    const body = await pageCode(page.id, cur.hash), code = newCode()
    if (!body) throw new Error('這一頁的內容不完整，先換回以前的版本或重新貼上')
    const old = pageLinks.list.filter(l => l.page === page.id).map(l => l.code)
    try {
        const { db } = await getFirebase()
        const { doc, runTransaction, Timestamp } = await import('firebase/firestore')
        const data = {
            v: 1, uid: user.uid, by: (user.name === '旅伴' ? '朋友' : user.name).slice(0, 40), page: page.id, name: page.name, desc: cur.desc, icon: page.icon, color: page.color,
            needs: [...cur.needs], format: cur.format, hash: cur.hash, size: cur.size, at: new Date().toISOString(),
            ...(cur.together ? { together: true } : {}), expiresAt: Timestamp.fromMillis(Date.now() + LINK_HOURS * HOUR),
        }
        await runTransaction(db, async tx => {
            tx.set(doc(db, 'pageLinks', code), data)
            tx.set(doc(db, 'pageLinks', code, 'code', 'body'), { body })
            for (const c of old) {
                tx.delete(doc(db, 'pageLinks', c, 'code', 'body'))
                tx.delete(doc(db, 'pageLinks', c))
            }
        })
        const link = readLink(code, data)!
        Object.assign(pageLinks, { uid: user.uid, list: [link, ...pageLinks.list.filter(l => !old.includes(l.code))] })
        return link
    } catch (e) { throw explain(e, '連結沒有做好') }
}
export async function stopLink(l: PageLink) {
    try { await removeLinks([l.code]) } catch (e) { throw explain(e, '沒有收回') }
}
/** 刪帳號：連結也要跟著不見 */
export async function deleteMyLinks(uid: string) {
    const all = await fetchMine(uid)
    if (all.length) await removeLinks(all.map(x => x.code))
}

// ---- 拿到連結的人 ----
const PENDING = 'easy_trip_pending_page_v1'
export const pendingPage = reactive({ code: '' })
/** App 啟動時呼叫：登入可能會整頁跳走再回來，所以先記在手機 */
export function capturePageLink() {
    const url = new URL(location.href), code = url.searchParams.get(LINK_PARAM)
    if (code != null) {
        // 網址不完整也留著，才能說「連結不能用了」，不會按了卻什麼都沒有
        localStorage.setItem(PENDING, CODE.test(code) ? code : 'x')
        url.searchParams.delete(LINK_PARAM)
        history.replaceState(history.state, '', url.pathname + url.search + url.hash)
    }
    pendingPage.code = localStorage.getItem(PENDING) || ''
}
export function clearPageLink() {
    localStorage.removeItem(PENDING)
    pendingPage.code = ''
}

/** 過期、收回、打錯都一樣讀不到，回傳 null */
export async function fetchLink(code: string): Promise<PageLink | null> {
    if (!CODE.test(code)) return null
    try {
        const { db } = await getFirebase()
        const { doc, getDocFromServer } = await import('firebase/firestore')
        const l = readLink(code, (await getDocFromServer(doc(db, 'pageLinks', code))).data())
        return l && l.expires > Date.now() ? l : null
    } catch (e) {
        if (String((e as { code?: string })?.code || '').includes('permission-denied')) return null
        throw new Error('讀不到這個連結，連上網路後再試一次')
    }
}
export const takenLink = (l: PageLink) => myPages.value.find(p => p.from?.trip === LINK_TRIP && p.from.id === l.page && p.from.uid === l.uid)
/** 變成自己的草稿，回傳要打開的位置。同一頁以前拿過，就是更新那一頁 */
export async function takeLink(l: PageLink): Promise<string> {
    const mine = takenLink(l), seen = mine?.draft?.hash === l.hash
    if (mine && (seen || (!mine.draft && mine.cur?.hash === l.hash))) return `/pages/${mine.id}${seen ? '/draft' : ''}`
    let body: unknown
    try {
        const { db } = await getFirebase()
        const { doc, getDocFromServer } = await import('firebase/firestore')
        body = (await getDocFromServer(doc(db, 'pageLinks', l.code, 'code', 'body'))).data()?.body
    } catch (e) { throw explain(e, '沒有拿到這一頁，連結可能剛失效') }
    if (typeof body !== 'string' || await fingerprint(body) !== l.hash) throw new Error('這一頁的內容不完整，請朋友重新做一個連結')
    const id = await addDraft(body, mine?.id, 'share', { from: { trip: LINK_TRIP, id: l.page, uid: l.uid, by: l.by, hash: l.hash }, look: { name: l.name, icon: l.icon, color: l.color } })
    return `/pages/${id}/draft`
}
