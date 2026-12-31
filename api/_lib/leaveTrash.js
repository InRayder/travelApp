/**
 * 刪除帳號時，離開別人放在回收桶裡的行程。
 * 丟進回收桶後成員名單只剩擁有者，旅伴自己讀不到也清不掉，所以由伺服器找出來（trashed.memberIds）。
 * 分兩步：先問有哪些日記照片，由本人從 Storage 刪掉，再清紀錄。反過來的話，照片會變成沒人找得到。
 */
import { FieldValue } from 'firebase-admin/firestore'

const MINE = ['diary', 'comments', 'pages', 'pageCode']

const trashedWith = async (db, uid) =>
    (await db.collection('trips').where('trashed.memberIds', 'array-contains', uid).get()).docs.filter(d => d.data().ownerId !== uid)

/** 我在裡面的日記照片，只給自己資料夾裡的 */
async function myPhotos(db, uid) {
    const trips = await trashedWith(db, uid)
    const found = await Promise.all(trips.map(async t => {
        const mine = await t.ref.collection('diary').where('uid', '==', uid).get()
        return mine.docs.flatMap(d => (d.data().photos || []).map(p => String(p?.path || ''))).filter(p => p.startsWith(`trips/${t.id}/diary/${uid}/`))
    }))
    return found.flat()
}

/** erase：連我寫的日記、投票、留言、分享的頁面也刪掉；沒有就只離開 */
async function leave(db, uid, erase) {
    const trips = await trashedWith(db, uid)
    for (const t of trips) {
        if (erase) {
            for (const col of MINE) {
                const mine = await t.ref.collection(col).where('uid', '==', uid).get()
                await Promise.all(mine.docs.map(d => d.ref.delete()))
            }
            await t.ref.collection('votes').doc(uid).delete()
        }
        // 還原時照 trashed.memberIds 放人回去，兩邊都要拿掉
        await db.runTransaction(async tx => {
            const data = (await tx.get(t.ref)).data()
            if (!data) return
            tx.update(t.ref, {
                memberIds: FieldValue.arrayRemove(uid), [`members.${uid}`]: FieldValue.delete(),
                ...(data.trashed ? { 'trashed.memberIds': FieldValue.arrayRemove(uid) } : {}),
            })
        })
    }
    return trips.length
}

export async function leaveTrash(db, uid, { step, erase } = {}) {
    if (step === 'photos') return { photos: await myPhotos(db, uid) }
    return { left: await leave(db, uid, erase === true) }
}
