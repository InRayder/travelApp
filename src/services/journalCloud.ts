/**
 * 手札在雲端怎麼放（只有本人能讀寫，見 firestore.rules）：
 *   users/{uid}/journal/{tripId}                 { v, order, orderAt, files, updatedAt }
 *   users/{uid}/journal/{tripId}/pages/{頁}      { v, at, body }  body 是那一頁的 JSON，空字串代表刪掉了
 *   users/{uid}/journal/{tripId}/files/{檔案}    { v, type, data } 照片和印章，一張一份
 * 照片放 Firestore 不放 Storage：不用另外開跨網域設定，一張約 200–400 KB，離 1 MB 的上限很遠。
 *
 * 全部用交易寫入：沒網路時會直接失敗，不會先排隊、之後才蓋掉別台裝置比較新的內容。
 */
import { getFirebase } from './firebase'
import { mergeOrder, type CloudBook, type CloudPage } from '../utils/journalSync'

const fs = () => import('firebase/firestore')
const base = (uid: string, tripId: string) => ['users', uid, 'journal', tripId] as const

export async function readCloudBook(uid: string, tripId: string): Promise<CloudBook | null> {
    const { db } = await getFirebase(), { doc, collection, getDocFromServer, getDocsFromServer } = await fs()
    const [book, pages] = await Promise.all([getDocFromServer(doc(db, ...base(uid, tripId))), getDocsFromServer(collection(db, ...base(uid, tripId), 'pages'))])
    const b = book.data()
    if (!b) return null
    return { order: b.order || [], orderAt: b.orderAt || '', files: b.files || [], pages: Object.fromEntries(pages.docs.map(d => [d.id, d.data() as CloudPage])) }
}
export async function hasCloudBook(uid: string, tripId: string): Promise<boolean> {
    const { db } = await getFirebase(), { doc, getDoc } = await fs()
    return (await getDoc(doc(db, ...base(uid, tripId)))).exists()
}

/** 送出改過的頁；雲端那一頁比較新就不蓋掉。回傳真的寫進去的頁 */
export async function writeCloudPages(uid: string, tripId: string, o: { pages: Record<string, CloudPage>; order: string[]; orderAt: string; files: string[] }): Promise<string[]> {
    const { db } = await getFirebase(), { doc, runTransaction } = await fs()
    const bookRef = doc(db, ...base(uid, tripId)), ids = Object.keys(o.pages)
    return runTransaction(db, async tx => {
        const cur = (await tx.get(bookRef)).data()
        const was = await Promise.all(ids.map(id => tx.get(doc(bookRef, 'pages', id))))
        const ok = ids.filter((_, i) => !(was[i].exists() && was[i].data()!.at > o.pages[ids[i]].at))
        ok.forEach(id => tx.set(doc(bookRef, 'pages', id), { v: 1, ...o.pages[id] }))
        const theirs: string[] = cur?.order || [], mine = !cur || o.orderAt >= (cur.orderAt || '')
        const gone = new Set(ok.filter(id => !o.pages[id].body))
        tx.set(bookRef, {
            v: 1,
            order: (mine ? mergeOrder(o.order, theirs) : mergeOrder(theirs, o.order)).filter(id => !gone.has(id)).slice(0, 400),
            orderAt: mine ? o.orderAt : cur!.orderAt,
            files: [...new Set([...(cur?.files || []), ...o.files])].slice(-600),
            updatedAt: new Date().toISOString(),
        })
        return ok
    })
}

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/s
export async function writeCloudFile(uid: string, tripId: string, id: string, data: string): Promise<void> {
    const m = DATA_URL.exec(data)
    if (!m) throw new Error('不是照片')
    const { db } = await getFirebase(), { doc, runTransaction, Bytes } = await fs()
    const bookRef = doc(db, ...base(uid, tripId)), body = Bytes.fromBase64String(m[2])
    await runTransaction(db, async tx => { tx.set(doc(bookRef, 'files', id), { v: 1, type: m[1], data: body }) })
}
export async function readCloudFile(uid: string, tripId: string, id: string): Promise<string | null> {
    const { db } = await getFirebase(), { doc, getDocFromServer } = await fs()
    const d = (await getDocFromServer(doc(db, ...base(uid, tripId), 'files', id))).data()
    return d ? `data:${d.type};base64,${d.data.toBase64()}` : null
}

/** 刪掉沒有任何一頁用到的照片 */
export async function dropCloudFiles(uid: string, tripId: string, ids: string[]): Promise<void> {
    if (!ids.length) return
    const { db } = await getFirebase(), { doc, runTransaction } = await fs()
    const bookRef = doc(db, ...base(uid, tripId)), gone = new Set(ids.slice(0, 300))
    await runTransaction(db, async tx => {
        const cur = (await tx.get(bookRef)).data()
        if (!cur) return
        gone.forEach(id => tx.delete(doc(bookRef, 'files', id)))
        tx.update(bookRef, { files: (cur.files as string[]).filter(id => !gone.has(id)) })
    })
}

export async function deleteCloudBook(uid: string, tripId: string): Promise<void> {
    const { db } = await getFirebase(), { doc, collection, getDocFromServer, getDocsFromServer, writeBatch } = await fs()
    const bookRef = doc(db, ...base(uid, tripId))
    const [book, pages] = await Promise.all([getDocFromServer(bookRef), getDocsFromServer(collection(bookRef, 'pages'))])
    // 書放最後刪：中途斷線的話，下次還找得到剩下的
    const refs = [...((book.data()?.files || []) as string[]).map(id => doc(bookRef, 'files', id)), ...pages.docs.map(d => d.ref), ...(book.exists() ? [bookRef] : [])]
    for (let i = 0; i < refs.length; i += 400) {
        const b = writeBatch(db)
        refs.slice(i, i + 400).forEach(r => b.delete(r))
        await b.commit()
    }
}
/** 刪除帳號時 */
export async function deleteCloudBooks(uid: string): Promise<void> {
    const { db } = await getFirebase(), { collection, getDocsFromServer } = await fs()
    for (const d of (await getDocsFromServer(collection(db, 'users', uid, 'journal'))).docs) await deleteCloudBook(uid, d.id)
}
