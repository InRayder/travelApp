/**
 * 旅行手札的存取，旅伴看不到。
 * - 一定先存在這台裝置（IndexedDB），沒網路也能編：
 *     books：每人每趟一本（版面和文字，加上同步紀錄）；files：這本用到的照片、印章（data URL），一張一筆
 * - 雲端行程登入後再備份到自己帳號底下（services/journalCloud.ts），換裝置打開就會拿回來
 *   規則還沒更新、沒網路、或寫不上去時，手札照樣留在這台裝置，下次再送
 * 這裡的 id 都是 journalId() 給的手札代號，不是行程 id：雲端行程的 id 旅伴都一樣，
 * 只用行程 id 的話，同一個瀏覽器換人登入會看到別人的手札。資料表的 tripId 欄位存的也是手札代號。
 */
import { reactive } from 'vue'
import { baseOrder, dirtyPages, mergeBooks, orderDirty, trackPages, type JournalSync } from '../utils/journalSync'
import { isCloudConfigured } from './firebase'
import { deleteCloudBook, deleteCloudBooks, dropCloudFiles, hasCloudBook, readCloudBook, readCloudFile, writeCloudFile, writeCloudPages } from './journalCloud'
import { isQuotaError, keepStorage, openIdb } from '../utils/idb'
import { usedFiles, type JournalBook } from '../utils/journal'

interface FileRow { key: string; tripId: string; id: string; data: string; /** 雲端有了 */ up?: boolean }
type BookRow = JournalBook & { sync?: JournalSync }
const db = openIdb('easy_trip_journal', 1, d => {
    d.createObjectStore('books', { keyPath: 'tripId' })
    d.createObjectStore('files', { keyPath: 'key' }).createIndex('tripId', 'tripId')
})
const SEEN = 'easy_trip_journal_seen_v1:'
const fileKey = (jid: string, id: string) => `${jid}/${id}`
/** 手札代號：雲端行程加上帳號，本機行程就是行程 id */
export const journalId = (tripId: string, uid: string) => (uid ? `${uid}:${tripId}` : tripId)
const filesOf = (jid: string) => db.read('files', s => s.index('tripId').getAll(jid) as IDBRequest<FileRow[]>)
const bookOf = (jid: string) => db.read('books', s => s.get(jid) as IDBRequest<BookRow | undefined>)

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
    const { sync: _, ...plain } = book || {}
    return { book: book ? plain as JournalBook : null, files: new Map(rows.filter(r => used.has(r.id)).map(r => [r.id, r.data])) }
}

/** 同一本的存檔和同步一次做一件，才不會互相蓋掉 */
const queues = new Map<string, Promise<unknown>>()
function inTurn<T>(jid: string, fn: () => Promise<T>): Promise<T> {
    const p = (queues.get(jid) || Promise.resolve()).catch(() => {}).then(fn)
    queues.set(jid, p)
    return p
}

const failed = (e: unknown) => {
    console.warn('[journal] 儲存失敗', e)
    return new Error(isQuotaError(e) ? '這台裝置的空間不夠，手札沒有存起來。刪掉幾張照片再試一次' : '手札沒有存起來，再試一次')
}

export async function saveBook(book: JournalBook): Promise<void> {
    try {
        const copy = JSON.parse(JSON.stringify(book)) as JournalBook
        await inTurn(book.tripId, async () => {
            const sync = trackPages(copy, await bookOf(book.tripId), new Date().toISOString())
            await db.write('books', s => { s('books').put({ ...copy, sync } satisfies BookRow) })
        })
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
        // 換到另一趟底下，雲端還沒有這一份
        const { sync, ...plain } = book
        s('books').put({ ...plain, tripId: to, ...(sync ? { sync: { ...sync, base: {}, orderBase: '' } } : {}) } satisfies BookRow)
        s('books').delete(from)
        rows.forEach(r => { s('files').put({ key: fileKey(to, r.id), tripId: to, id: r.id, data: r.data } satisfies FileRow); s('files').delete(r.key) })
    })
    const seen = localStorage.getItem(SEEN + from)
    if (seen) { localStorage.setItem(SEEN + to, seen); localStorage.removeItem(SEEN + from) }
}

/** 刪除帳號時：刪掉雲端和這台裝置上屬於這個帳號的手札（本機行程的留著） */
export async function deleteMyJournals(uid: string): Promise<void> {
    const mine = (k: IDBValidKey) => String(k).startsWith(`${uid}:`)
    const [books, files] = await Promise.all([db.read('books', s => s.getAllKeys()), db.read('files', s => s.getAllKeys())])
    await db.write(['books', 'files'], s => {
        books.filter(mine).forEach(k => s('books').delete(k))
        files.filter(mine).forEach(k => s('files').delete(k))
    })
    Object.keys(localStorage).filter(k => k.startsWith(`${SEEN}${uid}:`)).forEach(k => localStorage.removeItem(k))
    if (isCloudConfigured) await deleteCloudBooks(uid)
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

/** 這台裝置上有沒有 */
export async function hasLocalJournal(jid: string): Promise<boolean> {
    await claim(jid)
    return !!(await bookOf(jid))
}
/** 這趟有沒有手札了；這台裝置沒有的話看雲端（一次打開 App 只問一次） */
const inCloud = new Map<string, Promise<boolean>>()
export async function hasJournal(jid: string): Promise<boolean> {
    if (await hasLocalJournal(jid)) return true
    const c = cloudOf(jid)
    if (!c) return false
    if (!inCloud.has(jid)) {
        const p = hasCloudBook(c.uid, c.tripId)
        p.catch(() => inCloud.delete(jid))
        inCloud.set(jid, p)
    }
    return inCloud.get(jid)!.catch(() => false)
}

// ---- 雲端備份 ----
/** 一本手札的照片最多備份多少（data URL 的長度）；超過的只留在這台裝置 */
export const MAX_CLOUD_BYTES = 50 * 1024 * 1024
/** 一張的上限，比規則的 1,000,000 bytes 小一點 */
const MAX_FILE = 980_000
const byteSize = (data: string) => Math.floor((data.length - data.indexOf(',') - 1) * .75)

/** 開著的那一本備份得怎樣：off 不用備份（本機行程）、busy 備份中、ok 好了、wait 還沒送出去、full 照片太多 */
export const journalBackup = reactive({ state: 'off' as 'off' | 'busy' | 'ok' | 'wait' | 'full' })

function cloudOf(jid: string): { uid: string; tripId: string } | null {
    const cut = jid.lastIndexOf(':')
    return isCloudConfigured && cut > 0 ? { uid: jid.slice(0, cut), tripId: jid.slice(cut + 1) } : null
}

/**
 * 和雲端合成一份，存回這台裝置。打開手札前呼叫。
 * wanted 回傳 false 代表等太久、已經用這台裝置的版本打開了，這時不能再動存好的書
 * （畫面上那份會把剛拿回來的蓋掉），留到下次打開再合。
 * 回傳 true：這台裝置原本沒有，整本是從雲端拿來的。
 */
export async function pullJournal(jid: string, wanted: () => boolean = () => true, onFile?: (id: string, data: string) => void): Promise<boolean> {
    const c = cloudOf(jid)
    if (!c) return false
    await claim(jid)
    const cloud = await readCloudBook(c.uid, c.tripId)
    if (!cloud) return false
    let brandNew = false
    const need = await inTurn(jid, async () => {
        if (!wanted()) return null
        const row = await bookOf(jid)
        brandNew = !row
        const m = mergeBooks(row ? { pages: row.pages, sync: row.sync ?? trackPages(row, row, row.updatedAt) } : null, cloud)
        if (!m.pages.length) return null
        await db.write('books', s => { s('books').put({ tripId: jid, v: 1, pages: m.pages, updatedAt: m.changed || !row ? new Date().toISOString() : row.updatedAt, sync: m.sync } satisfies BookRow) })
        return usedFiles(m.pages)
    })
    if (!need) return false
    const have = new Set((await filesOf(jid)).map(r => r.id)), missing = [...need].filter(id => !have.has(id))
    const next = async (): Promise<void> => {
        for (let id = missing.pop(); id; id = missing.pop()) {
            // 少一張照片不要擋住整本，下次打開再拿
            const data = await readCloudFile(c.uid, c.tripId, id).catch(e => { console.warn('[journal] 照片拿不到', e); return null })
            if (data) await db.write('files', s => { s('files').put({ key: fileKey(jid, id), tripId: jid, id, data, up: true } satisfies FileRow) })
            if (data) onFile?.(id, data)
        }
    }
    await Promise.all([next(), next(), next(), next()])
    const spare = cloud.files.filter(id => !need.has(id))
    if (spare.length && !dirtyLeft(await bookOf(jid))) await dropCloudFiles(c.uid, c.tripId, spare).catch(e => console.warn('[journal] 雲端清理失敗', e))
    return brandNew
}
const dirtyLeft = (row?: BookRow) => !!row && (!row.sync || dirtyPages(row.sync).length > 0 || orderDirty(row.sync, row.pages))

/** 太大的照片（很少）壓小一點再送 */
async function fitCloud(data: string): Promise<string | null> {
    if (byteSize(data) <= MAX_FILE) return data
    const im = new Image()
    im.src = data
    await im.decode()
    const k = Math.min(1, 1100 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas')
    c.width = Math.round(im.naturalWidth * k)
    c.height = Math.round(im.naturalHeight * k)
    c.getContext('2d')?.drawImage(im, 0, 0, c.width, c.height)
    const out = c.toDataURL('image/jpeg', .7)
    return byteSize(out) <= MAX_FILE ? out : null
}

/** 正在畫面上編輯的那一本：存好的書不能從背景改掉 */
let editing = ''
export const holdJournal = (jid: string) => { editing = jid }

/** 把改過的頁和新照片送上去。回傳有沒有全部送完（照片太多時是 false） */
async function push(jid: string): Promise<boolean> {
    const c = cloudOf(jid)
    if (!c) return true
    await claim(jid)
    let row = await bookOf(jid)
    if (!row) return true
    if (!row.sync) {
        // 還沒有同步功能以前就有的手札：補上紀錄再送
        row = await inTurn(jid, async () => {
            const r = (await bookOf(jid))!, withSync: BookRow = { ...r, sync: r.sync ?? trackPages(r, r, r.updatedAt) }
            await db.write('books', s => { s('books').put(withSync) })
            return withSync
        })
    }
    // 兩台裝置各開過一本：要先合起來再送，不然會多出一份封面和空白頁
    if (!Object.keys(row.sync!.base).length && await hasCloudBook(c.uid, c.tripId)) {
        if (editing === jid) throw new Error('關上手札後再合併')
        await pullJournal(jid, () => editing !== jid)
        row = (await bookOf(jid))!
    }
    const { pages } = row, sync = row.sync!, used = usedFiles(pages)
    // 照片先送，別台裝置才不會先看到空的相框
    let all = true, total = 0
    const sent: string[] = []
    for (const f of (await filesOf(jid)).filter(r => used.has(r.id)).sort((a, b) => Number(!!b.up) - Number(!!a.up))) {
        total += byteSize(f.data)
        if (f.up) { sent.push(f.id); continue }
        const data = total <= MAX_CLOUD_BYTES ? await fitCloud(f.data).catch(() => null) : null
        if (!data) { all = false; continue }
        await writeCloudFile(c.uid, c.tripId, f.id, data)
        await db.write('files', s => { s('files').put({ ...f, up: true } satisfies FileRow) })
        sent.push(f.id)
    }
    const dirty = dirtyPages(sync)
    if (!dirty.length && !orderDirty(sync, pages)) return all
    const byId = new Map(pages.map(p => [p.id, p])), done: string[] = []
    const chunks = dirty.length ? Array.from({ length: Math.ceil(dirty.length / 10) }, (_, i) => dirty.slice(i * 10, i * 10 + 10)) : [[]]
    for (const ids of chunks) done.push(...await writeCloudPages(c.uid, c.tripId, {
        pages: Object.fromEntries(ids.map(id => { const p = byId.get(id); return [id, { at: sync.mod[id].at, body: p ? JSON.stringify(p) : '' }] })),
        order: pages.map(p => p.id), orderAt: sync.orderAt, files: sent,
    }))
    await inTurn(jid, async () => {
        const now = await bookOf(jid)
        if (!now?.sync) return
        const base = { ...now.sync.base }
        done.forEach(id => { base[id] = sync.mod[id].h })
        await db.write('books', s => { s('books').put({ ...now, sync: { ...now.sync!, base, orderBase: baseOrder(pages) } } satisfies BookRow) })
    })
    return all
}

const pushing = new Map<string, Promise<void>>(), again = new Set<string>()
/** 備份一本；正在備份時又改了，做完再送一次 */
export function pushJournal(jid: string): Promise<void> {
    if (!cloudOf(jid)) return Promise.resolve()
    const going = pushing.get(jid)
    if (going) { again.add(jid); return going }
    const p = (async () => {
        journalBackup.state = 'busy'
        try {
            let all: boolean
            do { again.delete(jid); all = await push(jid) } while (again.has(jid))
            journalBackup.state = all ? 'ok' : 'full'
        } catch (e) {
            console.warn('[journal] 還沒備份到雲端，先存在這台裝置', e)
            journalBackup.state = 'wait'
        } finally {
            again.delete(jid)
            pushing.delete(jid)
        }
    })()
    pushing.set(jid, p)
    return p
}

/** 登入後在背景做：這台裝置上還沒備份的手札（包括有這個功能以前做的）一本一本送上去 */
export async function backupJournals(uid: string, tripIds: string[]): Promise<void> {
    if (!isCloudConfigured) return
    const mine = new Set(tripIds.map(id => journalId(id, uid)))
    for (const k of await db.read('books', s => s.getAllKeys())) {
        const jid = String(k)
        if (!mine.has(jid)) continue
        const row = await bookOf(jid), used = usedFiles(row?.pages || [])
        if (!dirtyLeft(row) && !(await filesOf(jid)).some(f => used.has(f.id) && !f.up)) continue
        await pushJournal(jid)
    }
}

/** 刪掉雲端上的那一本 */
export async function deleteJournalCloud(tripId: string, uid: string): Promise<void> {
    if (isCloudConfigured && uid) await deleteCloudBook(uid, tripId)
}
