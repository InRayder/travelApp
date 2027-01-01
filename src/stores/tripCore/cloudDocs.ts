/**
 * 行程 ↔ Firestore 文件的轉換（純函式，不碰 Firebase，方便單獨測試）。
 *
 * 一個行程拆成多份文件，讓「兩人同時改不同天」「同時各記一筆帳」不會互相蓋掉：
 *   trips/{tripId}                      標題、日期、旅伴、設定、幣別、備案、成員
 *   trips/{tripId}/days/d000…           每天一份
 *   trips/{tripId}/expenses/{id}        每筆記帳一份
 *   trips/{tripId}/guides/{id}          每篇攻略一份
 *   trips/{tripId}/checklists/{id}      每個清單分類一份
 *   trips/{tripId}/passes/{id}          每張票券一份（圖片可能很大，不放進行程主文件）
 *
 * 這裡的「路徑」都是相對於 trips/{tripId} 的字串，例如 'trip'、'days/d003'、'expenses/abc'。
 */
import type { ChecklistCategory, Currency, Day, Event, Expense, Guide, Settings, TransportPass } from '../types'

/** saveData 寫進 localStorage、也是上傳雲端的行程內容（不含 AI 設定） */
export interface TripSnapshot {
    title: string
    startDate: string
    settings: Omit<Settings, 'aiSettings'>
    travelers: string[]
    /** 旅伴 ID → 名稱；舊資料沒有（travelers 直接是名字） */
    travelerNames?: Record<string, string>
    days: Day[]
    backups: Event[]
    expenses: Expense[]
    passes: TransportPass[]
    attractionGuides: Record<string, Guide>
    checklists: ChecklistCategory[]
    currencies: Record<string, Currency>
}

export type CloudDoc = Record<string, any>
export type CloudDocs = Record<string, CloudDoc>

export const TRIP_DOC = 'trip'
export const SUBCOLLECTIONS = ['days', 'expenses', 'guides', 'checklists', 'passes'] as const
export type SubcollectionName = typeof SUBCOLLECTIONS[number]

/**
 * 不屬於行程內容、由雲端管理的欄位（成員、權限、建立者、時間戳記）。
 * 比對「有沒有改過」時會忽略，寫回時從雲端現有的文件原樣帶回去。
 */
// archivedAt／archivedBy（封存）只由擁有者直接寫主文件（services/archive.ts）
// trashed（在回收桶）也是擁有者直接寫（services/trash.ts）
// joinAfter（移除、改權限的時間）由擁有者直接寫（services/members.ts）；漏掉的話會被當成「本機改過」，旅伴的 App 會一直互相重寫
// settlement（結算鎖定）由有記帳權限的人直接寫主文件，不跟著行程內容比對、上傳
export const META_KEYS = ['ownerId', 'memberIds', 'members', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'schemaVersion', 'settlement', 'archivedAt', 'archivedBy', 'trashed', 'joinAfter'] as const

/** 文件超過這個大小（字元數）就不上傳圖片；Firestore 單一文件上限 1 MiB */
export const MAX_INLINE_IMAGE_CHARS = 700_000

const ORDER = '_o'
const DAY_INDEX = '_i'
const GUIDE_KEY = '_key'

/** 去掉 undefined（Firestore 不接受）並深拷貝 */
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null))

export function dayDocId(index: number): string {
    return 'd' + String(index).padStart(3, '0')
}

/** 只留內容欄位 */
export function contentOf(doc: CloudDoc | undefined): CloudDoc | undefined {
    if (!doc) return undefined
    const out: CloudDoc = {}
    for (const k of Object.keys(doc)) {
        if (!(META_KEYS as readonly string[]).includes(k)) out[k] = doc[k]
    }
    return out
}

/** 只留雲端管理欄位 */
export function metaOf(doc: CloudDoc | undefined): CloudDoc {
    const out: CloudDoc = {}
    if (!doc) return out
    for (const k of META_KEYS) if (doc[k] !== undefined) out[k] = doc[k]
    return out
}

/** 鍵排序後的 JSON，當作內容指紋 */
export function stableStringify(value: any): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value)
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']'
    const keys = Object.keys(value).filter(k => value[k] !== undefined).sort()
    return '{' + keys.map(k => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}'
}

/** cyrb53 雜湊：輕量的 53-bit 雜湊，只用來比對內容有沒有變，不涉及安全性 */
export function hashString(str: string): string {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i)
        h1 = Math.imul(h1 ^ ch, 2654435761)
        h2 = Math.imul(h2 ^ ch, 1597334677)
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + ':' + str.length.toString(36)
}

/** 文件內容指紋（忽略雲端管理欄位）；文件不存在時為空字串 */
export function hashDoc(doc: CloudDoc | undefined): string {
    return doc ? hashString(stableStringify(contentOf(doc))) : ''
}

export function hashAll(docs: CloudDocs): Record<string, string> {
    const out: Record<string, string> = {}
    for (const p of Object.keys(docs)) out[p] = hashDoc(docs[p])
    return out
}

/**
 * 行程 → 文件。
 * @param orders 已存在文件的排序值（從雲端讀到的 _o），讓既有項目的順序與指紋保持不變；
 *               新項目依目前陣列順序接在後面。
 */
export function splitTrip(snap: TripSnapshot, orders: Record<string, number> = {}, now: number = Date.now()): CloudDocs {
    const docs: CloudDocs = {}
    docs[TRIP_DOC] = plain({
        title: snap.title,
        startDate: snap.startDate,
        settings: snap.settings,
        travelers: snap.travelers,
        // 舊資料沒有這個欄位：空的就不寫，避免只是讀取就被當成有修改
        ...(snap.travelerNames && Object.keys(snap.travelerNames).length ? { travelerNames: snap.travelerNames } : {}),
        currencies: snap.currencies,
        backups: snap.backups
    })

    snap.days.forEach((day, i) => {
        docs['days/' + dayDocId(i)] = plain({ ...day, [DAY_INDEX]: i })
    })

    let next = 0
    const orderFor = (path: string) => {
        if (orders[path] !== undefined) return orders[path]
        return now + next++
    }

    snap.expenses.forEach(exp => {
        const path = 'expenses/' + exp.id
        docs[path] = plain({ ...exp, [ORDER]: orderFor(path) })
    })

    Object.entries(snap.attractionGuides).forEach(([key, guide]) => {
        const path = 'guides/' + safeId(guide.id || key)
        docs[path] = plain({ ...guide, [GUIDE_KEY]: key, [ORDER]: orderFor(path) })
    })

    snap.checklists.forEach(list => {
        const path = 'checklists/' + safeId(list.id)
        docs[path] = plain({ ...list, [ORDER]: orderFor(path) })
    })

    snap.passes.forEach(pass => {
        const path = 'passes/' + safeId(pass.id)
        const tooLarge = (pass.imageUrl || '').length > MAX_INLINE_IMAGE_CHARS
        docs[path] = plain({ ...pass, imageUrl: tooLarge ? '' : pass.imageUrl, [ORDER]: orderFor(path) })
    })

    return docs
}

/** Firestore 文件 id 不能含 / 也不能是 . 或 .. */
export function safeId(id: string): string {
    const cleaned = String(id || '').replace(/\//g, '_')
    return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : '_' + cleaned
}

/** 各文件目前的排序值，給 splitTrip 沿用 */
export function ordersOf(docs: CloudDocs): Record<string, number> {
    const out: Record<string, number> = {}
    for (const [path, doc] of Object.entries(docs)) {
        if (typeof doc[ORDER] === 'number') out[path] = doc[ORDER]
    }
    return out
}

function strip<T>(doc: CloudDoc, ...keys: string[]): T {
    const out = { ...contentOf(doc) }
    for (const k of keys) delete out[k]
    return out as T
}

function sortedChildren(docs: CloudDocs, prefix: string, key: string): CloudDoc[] {
    return Object.entries(docs)
        .filter(([p]) => p.startsWith(prefix + '/'))
        .sort(([pa, a], [pb, b]) => ((a[key] ?? 0) - (b[key] ?? 0)) || (pa < pb ? -1 : pa > pb ? 1 : 0))
        .map(([, d]) => d)
}

/** 文件 → 行程。沒有主文件時回傳 null（例如還沒從雲端讀到） */
export function mergeTrip(docs: CloudDocs): TripSnapshot | null {
    const main = docs[TRIP_DOC]
    if (!main) return null
    const guides: Record<string, Guide> = {}
    sortedChildren(docs, 'guides', ORDER).forEach(d => {
        const key = d[GUIDE_KEY] || d.id
        guides[key] = strip<Guide>(d, GUIDE_KEY, ORDER)
    })
    return {
        title: main.title || '',
        startDate: main.startDate || '',
        settings: main.settings || { currency: 'JPY', timeFormat: '24h' },
        travelers: main.travelers || [],
        ...(main.travelerNames && Object.keys(main.travelerNames).length ? { travelerNames: main.travelerNames } : {}),
        currencies: main.currencies || {},
        backups: main.backups || [],
        days: sortedChildren(docs, 'days', DAY_INDEX).map(d => strip<Day>(d, DAY_INDEX)),
        expenses: sortedChildren(docs, 'expenses', ORDER).map(d => strip<Expense>(d, ORDER)),
        attractionGuides: guides,
        checklists: sortedChildren(docs, 'checklists', ORDER).map(d => strip<ChecklistCategory>(d, ORDER)),
        passes: sortedChildren(docs, 'passes', ORDER).map(d => strip<TransportPass>(d, ORDER))
    }
}

/** 找出要寫入與刪除的文件：跟「上次確認的雲端版本」不同的才寫 */
export function diffDocs(synced: Record<string, string>, local: CloudDocs): { set: string[]; del: string[] } {
    const set = Object.keys(local).filter(p => hashDoc(local[p]) !== synced[p])
    const del = Object.keys(synced).filter(p => !(p in local))
    return { set, del }
}

/**
 * 收到雲端更新時，決定每份文件用哪個版本：
 * 本機改過、還沒上傳的（指紋跟上次確認的雲端版本不同）保留本機版，其餘一律用雲端版。
 * 本機刪掉、還沒上傳的也維持刪除。
 */
export function reconcile(
    remote: CloudDocs,
    local: CloudDocs,
    synced: Record<string, string>
): { docs: CloudDocs; dirty: boolean } {
    const out: CloudDocs = {}
    let dirty = false
    const paths = new Set([...Object.keys(remote), ...Object.keys(local), ...Object.keys(synced)])
    for (const p of paths) {
        const localChanged = (p in synced) ? hashDoc(local[p]) !== synced[p] : (p in local)
        if (localChanged) {
            dirty = true
            if (local[p]) out[p] = local[p]
        } else if (remote[p]) {
            out[p] = remote[p]
        }
    }
    return { docs: out, dirty }
}
