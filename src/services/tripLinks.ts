/**
 * 用連結把行程給不在同一趟的朋友，讓他複製成自己的一趟。24 小時失效，可以提早收回。
 *   tripLinks/{code}   行程名稱、挑過的內容（utils/sharedTrip.ts）、誰分享的、到期時間
 */
import { reactive } from 'vue'
import { getCloudUser } from './cloudSync'
import { readTrip } from './copyTrip'
import { getFirebase } from './firebase'
import { explain, HOUR, isDenied, LINK_CODE, LINK_HOURS, millis, newCode, pendingLink, shareUrl } from './linkShare'
import { payProfile } from './payProfile'
import { getTripStorageKey } from '../stores/tripList'
import type { CopySource } from '../utils/copyTrip'
import { accountWords, findPrivate, tripWords, type PrivateHit } from '../utils/pagePrivacy'
import { cleanTrip, toShared, type ShareOptions } from '../utils/sharedTrip'

const PARAM = 'copy', MAX = 250000
export interface TripLink { code: string; uid: string; by: string; /** 分享的人那邊的行程 id */ trip: string; name: string; expires: number; content: CopySource | null }

function readLink(code: string, d: Record<string, unknown> | undefined): TripLink | null {
    if (!d || !LINK_CODE.test(code) || typeof d.uid !== 'string') return null
    const text = (v: unknown, n: number) => typeof v === 'string' ? v.slice(0, n) : ''
    let content: CopySource | null = null
    try { content = cleanTrip(JSON.parse(text(d.body, MAX))) } catch { /* 內容壞了就當作不能用 */ }
    return { code, uid: d.uid, by: text(d.by, 40), trip: text(d.trip, 80), name: text(d.name, 80), expires: millis(d.expiresAt), content }
}
export const tripLinkUrl = (code: string) => shareUrl(PARAM, code)

// ---- 分享的人 ----
/** 我做的、還沒過期的連結。一趟一個 */
export const tripLinks = reactive({ uid: '', list: [] as TripLink[] })
export const tripLinkOf = (tripId: string) => tripLinks.uid === getCloudUser()?.uid ? tripLinks.list.find(l => l.trip === tripId && l.expires > Date.now()) : undefined

async function remove(codes: string[]) {
    const { db } = await getFirebase()
    const { doc, runTransaction } = await import('firebase/firestore')
    // 用交易：沒網路時直接失敗，不會以為已經收回了
    await runTransaction(db, async tx => { for (const c of codes) tx.delete(doc(db, 'tripLinks', c)) })
    tripLinks.list = tripLinks.list.filter(l => !codes.includes(l.code))
}
async function fetchMine(uid: string) {
    const { db } = await getFirebase()
    const { collection, getDocsFromServer, query, where } = await import('firebase/firestore')
    return (await getDocsFromServer(query(collection(db, 'tripLinks'), where('uid', '==', uid)))).docs.map(d => ({ code: d.id, link: readLink(d.id, d.data()) }))
}
/** 讀我做過的連結，順便清掉過期的 */
export async function loadTripLinks() {
    const uid = getCloudUser()?.uid
    if (!uid) return
    try {
        const all = await fetchMine(uid), live = all.flatMap(x => x.link && x.link.expires > Date.now() ? x.link : [])
        if (getCloudUser()?.uid !== uid) return
        Object.assign(tripLinks, { uid, list: live })
        const dead = all.map(x => x.code).filter(c => !live.some(l => l.code === c))
        if (dead.length) await remove(dead)
    } catch (e) { console.warn('[tripLinks] 讀不到做過的連結', e) }
}

/** 這趟會給出去的內容，畫面上列給使用者看；這台裝置上沒有就是 null */
export function shareContent(tripId: string, o: ShareOptions): CopySource | null {
    const src = readTrip(tripId, false)
    return src && toShared(src, o)
}
/** 要給的內容裡有沒有旅伴名字、訂位代號、電話…（只在手機上比對；地點本來就要給，不算） */
export function checkTrip(tripId: string, content: CopySource): PrivateHit[] {
    let words: PrivateHit[] = []
    try { words = tripWords(JSON.parse(localStorage.getItem(getTripStorageKey(tripId)) || '{}')).filter(w => w.kind === '旅伴名字' || w.kind === '訂位代號') } catch { /* 讀不到就只找電話、Email 這些 */ }
    // 座標、網址裡的長數字會被當成卡號、電話
    const text = JSON.stringify(content, (k, v) => typeof v === 'number' || /^(mapUrl|coordinates|coverKeys|id)$/.test(k) ? undefined : v)
    return findPrivate(text, [...accountWords(getCloudUser() || {}, payProfile.accounts), ...words])
}
/** 做一個 24 小時的連結；這趟原本的連結同時失效 */
export async function createTripLink(tripId: string, content: CopySource): Promise<TripLink> {
    const user = getCloudUser()
    if (!user) throw new Error('要先登入才能做連結')
    const body = JSON.stringify(content), code = newCode()
    if (body.length > MAX) throw new Error('這趟內容太多，先不要給攻略再試一次')
    const old = tripLinks.list.filter(l => l.trip === tripId).map(l => l.code)
    try {
        const { db } = await getFirebase()
        const { doc, runTransaction, Timestamp } = await import('firebase/firestore')
        const data = { v: 1, uid: user.uid, by: (user.name === '旅伴' ? '朋友' : user.name).slice(0, 40), trip: tripId, name: content.title, body, expiresAt: Timestamp.fromMillis(Date.now() + LINK_HOURS * HOUR) }
        await runTransaction(db, async tx => {
            tx.set(doc(db, 'tripLinks', code), data)
            for (const c of old) tx.delete(doc(db, 'tripLinks', c))
        })
        const link = readLink(code, data)!
        Object.assign(tripLinks, { uid: user.uid, list: [link, ...tripLinks.list.filter(l => !old.includes(l.code))] })
        return link
    } catch (e) { throw explain(e, '連結沒有做好') }
}
export async function stopTripLink(l: TripLink) {
    try { await remove([l.code]) } catch (e) { throw explain(e, '沒有收回') }
}
/** 刪帳號：連結也要跟著不見 */
export async function deleteMyTripLinks(uid: string) {
    const all = await fetchMine(uid)
    if (all.length) await remove(all.map(x => x.code))
}

// ---- 拿到連結的人 ----
const pending = pendingLink(PARAM, 'easy_trip_pending_copy_v1')
/** App 啟動時呼叫 captureTripLink */
export const pendingTrip = pending.state, captureTripLink = pending.capture, clearTripLink = pending.clear

/** 過期、收回、打錯都一樣讀不到，回傳 null */
export async function fetchTripLink(code: string): Promise<TripLink | null> {
    if (!LINK_CODE.test(code)) return null
    try {
        const { db } = await getFirebase()
        const { doc, getDocFromServer } = await import('firebase/firestore')
        const l = readLink(code, (await getDocFromServer(doc(db, 'tripLinks', code))).data())
        return l?.content && l.expires > Date.now() ? l : null
    } catch (e) {
        if (isDenied(e)) return null
        throw new Error('讀不到這個連結，連上網路後再試一次')
    }
}
