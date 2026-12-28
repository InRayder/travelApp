/**
 * 聊天 App（Claude）提出的修改：先放著，等使用者在 App 看過再套用。伺服器從頭到尾不改行程。
 *
 * Firestore（只有 Admin SDK 能讀寫）：
 *   tripProposals/{內容的 sha256}  { uid, grantId, app, tripId, title, reason, changes, at }
 * 開新行程的 tripId 是空的，多一個 newTrip { title, startDate, days, country, city, people }，changes 是對空白行程的修改。
 * changes 的每一項：{ type: add | update | remove, day, id, before, set }。
 * before 是提案當時那一站的樣子，App 用來看之後有沒有被改過；套用在 src/utils/tripProposal.ts。
 */
import { createHash } from 'node:crypto'
import { APP_NAMES } from '../../shared/connector.js'

/** 放著沒處理的，過幾天就清掉 */
export const KEEP_DAYS = 14
export const MAX_PROPOSALS = 20

const mine = async (db, uid) => (await db.collection('tripProposals').where('uid', '==', uid).get()).docs
/** 還沒過期，而且提的 App 還在名單上 */
const fresh = (d, now) => d.data().at >= now - KEEP_DAYS * 86400_000 && !!APP_NAMES[d.data().app]

export const countProposals = async (db, uid, now) => (await mine(db, uid)).filter(d => fresh(d, now)).length

/** grantId 為 null 時全部清掉 */
export async function dropProposals(db, uid, grantId) {
    await Promise.all((await mine(db, uid)).filter(d => grantId === null || d.data().grantId === grantId).map(d => d.ref.delete()))
}

/** 存一份；內容一樣的只會有一份，重送也不會重複。滿了回 null。replaces 是要換掉的開新行程草稿，只換得掉自己的 */
export async function saveProposal(db, p, now, replaces = '') {
    const id = createHash('sha256').update(JSON.stringify([p.uid, p.tripId, p.changes, ...(p.newTrip ? [p.newTrip] : [])])).digest('hex').slice(0, 32)
    const docs = await mine(db, p.uid), old = docs.filter(d => !fresh(d, now) || (d.id === replaces && d.id !== id && d.data().newTrip))
    await Promise.all(old.map(d => d.ref.delete()))
    if (docs.length - old.length >= MAX_PROPOSALS && !docs.some(d => d.id === id)) return null
    await db.doc(`tripProposals/${id}`).set({ ...p, at: now })
    return id
}

/** 等著看的，新的在前；行程刪了或已經退出的順手清掉 */
export async function listProposals(db, uid, now) {
    const out = []
    for (const d of await mine(db, uid)) {
        const { app, tripId, title, reason, changes, at, newTrip } = d.data()
        const trip = newTrip ? null : (await db.doc(`trips/${tripId}`).get()).data()
        if (!fresh(d, now) || (!newTrip && !trip?.memberIds?.includes(uid))) await d.ref.delete()
        else out.push({ id: d.id, app, tripId, title: String(trip?.title || title), reason, changes, at, ...(newTrip ? { newTrip } : {}) })
    }
    return out.sort((a, b) => b.at - a.at)
}

/** 套用或不要之前先拿掉。已經不在了回 false，兩台裝置同時按也只有一台會成功 */
export function takeProposal(db, uid, id) {
    const ref = db.doc(`tripProposals/${id}`)
    return db.runTransaction(async tx => {
        if ((await tx.get(ref)).data()?.uid !== uid) return false
        tx.delete(ref)
        return true
    })
}
