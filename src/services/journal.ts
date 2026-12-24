/**
 * 旅行手札的存取。目前存在這台裝置（IndexedDB），不上傳、旅伴看不到：
 *   books：一趟一本（版面和文字）；files：這本用到的照片、印章（data URL），一張一筆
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
const fileKey = (tripId: string, id: string) => `${tripId}/${id}`
const filesOf = (tripId: string) => db.read('files', s => s.index('tripId').getAll(tripId) as IDBRequest<FileRow[]>)
const bookOf = (tripId: string) => db.read('books', s => s.get(tripId) as IDBRequest<JournalBook | undefined>)

export async function loadJournal(tripId: string): Promise<{ book: JournalBook | null; files: Map<string, string> }> {
    const [book, rows] = await Promise.all([bookOf(tripId), filesOf(tripId)])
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

export async function saveJournalFile(tripId: string, id: string, data: string): Promise<void> {
    try {
        await db.write('files', s => { s('files').put({ key: fileKey(tripId, id), tripId, id, data } satisfies FileRow) })
    } catch (e) { throw failed(e) }
}

/** 本機行程上傳、或雲端行程改回本機後 id 會換，手札要跟著走 */
export async function moveJournal(from: string, to: string): Promise<void> {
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

export async function deleteJournal(tripId: string): Promise<void> {
    const rows = await filesOf(tripId)
    await db.write(['books', 'files'], s => {
        s('books').delete(tripId)
        rows.forEach(r => s('files').delete(r.key))
    })
    localStorage.removeItem(SEEN + tripId)
}

/** 看過的素材：沒看過的會在手札和今天頁標出來 */
export function seenMaterials(tripId: string): Set<string> {
    try {
        const raw = JSON.parse(localStorage.getItem(SEEN + tripId) || '[]')
        return new Set(Array.isArray(raw) ? raw : [])
    } catch { return new Set() }
}
export function markSeen(tripId: string, keys: string[]) {
    const seen = seenMaterials(tripId), before = seen.size
    keys.forEach(k => seen.add(k))
    if (seen.size !== before) try { localStorage.setItem(SEEN + tripId, JSON.stringify([...seen])) } catch { /* 存不下就算了，下次再標一次 */ }
}

/** 每一頁都貼了東西（圖鑑的「手札完成」）。只讀書，不讀照片 */
export async function journalDone(tripId: string): Promise<boolean> {
    const book = await bookOf(tripId)
    return !!book && book.pages.length > 1 && book.pages.every(p => p.items.length > 0)
}

/** 這趟有沒有手札了 */
export const hasJournal = async (tripId: string) => !!(await bookOf(tripId))
