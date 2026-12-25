/**
 * 旅行手札的存取。目前存在這台裝置（IndexedDB），不上傳、旅伴看不到：
 *   books：每人每趟一本（版面和文字）；files：這本用到的照片、印章（data URL），一張一筆
 * 這裡的 id 都是 journalId() 給的手札代號，不是行程 id：雲端行程的 id 旅伴都一樣，
 * 只用行程 id 的話，同一個瀏覽器換人登入會看到別人的手札。資料表的 tripId 欄位存的也是手札代號。
 * 之後要存雲端時，換掉這個檔案就好。
 */
import { isQuotaError, keepStorage, openIdb } from '../utils/idb'
import { apToSticker, usedFiles, type JournalBook } from '../utils/journal'

interface FileRow { key: string; tripId: string; id: string; data: string }
const db = openIdb('easy_trip_journal', 1, d => {
    d.createObjectStore('books', { keyPath: 'tripId' })
    d.createObjectStore('files', { keyPath: 'key' }).createIndex('tripId', 'tripId')
})
const SEEN = 'easy_trip_journal_seen_v1:'
const fileKey = (jid: string, id: string) => `${jid}/${id}`
/** 手札代號：雲端行程加上帳號，本機行程就是行程 id */
export const journalId = (tripId: string, uid: string) => (uid ? `${uid}:${tripId}` : tripId)
const filesOf = (jid: string) => db.read('files', s => s.index('tripId').getAll(jid) as IDBRequest<FileRow[]>)
const bookOf = (jid: string) => db.read('books', s => s.get(jid) as IDBRequest<JournalBook | undefined>)

/** 以前雲端行程的手札沒有記帳號：第一個用到的帳號接收，搬到自己的代號底下 */
const claims = new Map<string, Promise<void>>()
function claim(id: string): Promise<void> {
    const cut = id.lastIndexOf(':')
    if (cut < 0) return Promise.resolve()
    let p = claims.get(id)
    if (!p) {
        p = (async () => { if (!await bookOf(id)) await rename(id.slice(cut + 1), id) })()
        // 失敗就下次再試；要讓呼叫的人知道，不然會以為還沒有手札而開一本新的
        p.catch(() => claims.delete(id))
        claims.set(id, p)
    }
    return p
}
/** 登入後呼叫：趁換人登入以前，先把舊手札歸到這個帳號 */
export async function claimJournals(tripIds: string[], uid: string): Promise<void> {
    for (const id of tripIds) await claim(journalId(id, uid))
}

export async function loadJournal(jid: string): Promise<{ book: JournalBook | null; files: Map<string, string> }> {
    await claim(jid)
    const [book, rows] = await Promise.all([bookOf(jid), filesOf(jid)])
    // 已經沒有任何一頁用到的檔案（刪掉的照片）順手清掉
    const used = usedFiles(book?.pages || []), unused = rows.filter(r => !used.has(r.id))
    if (unused.length) await db.write('files', s => unused.forEach(r => s('files').delete(r.key))).catch(e => console.warn('[journal] 清理失敗', e))
    return { book: book ? apToSticker(book) : null, files: new Map(rows.filter(r => used.has(r.id)).map(r => [r.id, r.data])) }
}

const failed = (e: unknown) => {
    console.warn('[journal] 儲存失敗', e)
    return new Error(isQuotaError(e) ? '這台裝置的空間不夠，手札沒有存起來。刪掉幾張照片再試一次' : '手札沒有存起來，再試一次')
}

export async function saveBook(book: JournalBook): Promise<void> {
    try {
        await db.write('books', s => { s('books').put(JSON.parse(JSON.stringify(book))) })
        keepStorage()
    } catch (e) { throw failed(e) }
}

export async function saveJournalFile(jid: string, id: string, data: string): Promise<void> {
    try {
        await db.write('files', s => { s('files').put({ key: fileKey(jid, id), tripId: jid, id, data } satisfies FileRow) })
    } catch (e) { throw failed(e) }
}

/** 本機行程上傳、或雲端行程改回本機後 id 會換，手札要跟著走 */
export async function moveJournal(from: string, to: string): Promise<void> {
    await claim(from)
    await rename(from, to)
}
async function rename(from: string, to: string): Promise<void> {
    const [book, rows] = await Promise.all([bookOf(from), filesOf(from)])
    if (!book) return
    await db.write(['books', 'files'], s => {
        s('books').put({ ...book, tripId: to })
        s('books').delete(from)
        rows.forEach(r => { s('files').put({ ...r, key: fileKey(to, r.id), tripId: to }); s('files').delete(r.key) })
    })
    const seen = localStorage.getItem(SEEN + from)
    if (seen) { localStorage.setItem(SEEN + to, seen); localStorage.removeItem(SEEN + from) }
}

/** 刪除帳號時：刪掉這台裝置上屬於這個帳號的手札（本機行程的留著） */
export async function deleteMyJournals(uid: string): Promise<void> {
    const mine = (k: IDBValidKey) => String(k).startsWith(`${uid}:`)
    const [books, files] = await Promise.all([db.read('books', s => s.getAllKeys()), db.read('files', s => s.getAllKeys())])
    await db.write(['books', 'files'], s => {
        books.filter(mine).forEach(k => s('books').delete(k))
        files.filter(mine).forEach(k => s('files').delete(k))
    })
    Object.keys(localStorage).filter(k => k.startsWith(`${SEEN}${uid}:`)).forEach(k => localStorage.removeItem(k))
}

export async function deleteJournal(jid: string): Promise<void> {
    await claim(jid)
    const rows = await filesOf(jid)
    await db.write(['books', 'files'], s => {
        s('books').delete(jid)
        rows.forEach(r => s('files').delete(r.key))
    })
    localStorage.removeItem(SEEN + jid)
}

/** 看過的素材：沒看過的會在手札和今天頁標出來 */
export function seenMaterials(jid: string): Set<string> {
    try {
        const raw = JSON.parse(localStorage.getItem(SEEN + jid) || '[]')
        return new Set(Array.isArray(raw) ? raw : [])
    } catch { return new Set() }
}
export function markSeen(jid: string, keys: string[]) {
    const seen = seenMaterials(jid), before = seen.size
    keys.forEach(k => seen.add(k))
    if (seen.size !== before) try { localStorage.setItem(SEEN + jid, JSON.stringify([...seen])) } catch { /* 存不下就算了，下次再標一次 */ }
}

/** 每一頁都貼了東西（圖鑑的「手札完成」）。只讀書，不讀照片 */
export async function journalDone(jid: string): Promise<boolean> {
    await claim(jid)
    const book = await bookOf(jid)
    return !!book && book.pages.length > 1 && book.pages.every(p => p.items.length > 0)
}

/** 這趟有沒有手札了 */
export async function hasJournal(jid: string): Promise<boolean> {
    await claim(jid)
    return !!(await bookOf(jid))
}
