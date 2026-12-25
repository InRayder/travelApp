/**
 * 手札在幾台裝置之間怎麼合在一起（純計算）。
 * 以「頁」為單位：兩邊都改過同一頁，留比較晚改的那一頁；不同頁的修改都留著。
 */
import type { JournalBook, JournalPage } from './journal'

/** 一頁最後一次修改：h 是內容的指紋，空字串代表刪掉了 */
export interface PageMark { at: string; h: string }
/** 跟著書存在這台裝置的同步紀錄 */
export interface JournalSync {
    /** 自動開好一本的時間；那之後沒動過的頁，不必和雲端的重複 */
    born: string
    mod: Record<string, PageMark>
    /** 上次和雲端一樣時每一頁的指紋 */
    base: Record<string, string>
    orderAt: string
    orderBase: string
}
/** body：這一頁的 JSON，空字串代表刪掉了 */
export interface CloudPage { at: string; body: string }
export interface CloudBook { order: string[]; orderAt: string; files: string[]; pages: Record<string, CloudPage> }

/** 內容的指紋（cyrb53） */
export function fingerprint(s: string): string {
    if (!s) return ''
    let a = 0xdeadbeef, b = 0x41c6ce57
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i)
        a = Math.imul(a ^ c, 2654435761)
        b = Math.imul(b ^ c, 1597334677)
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
const orderKey = (ids: string[]) => ids.join('|')

/** 存檔時記下哪幾頁改過。prev 是上次的紀錄，old 是上次存的書 */
export function trackPages(book: JournalBook, old: (JournalBook & { sync?: JournalSync }) | undefined, now: string): JournalSync {
    // 還沒有同步功能以前就有的手札：每一頁都當作那時候改的
    const prev: JournalSync = old?.sync ?? {
        born: old ? '' : now, base: {}, orderAt: old?.updatedAt || now, orderBase: '',
        mod: Object.fromEntries((old?.pages || []).map(p => [p.id, { at: old!.updatedAt || now, h: fingerprint(JSON.stringify(p)) }])),
    }
    const mod: Record<string, PageMark> = {}
    for (const p of book.pages) {
        const h = fingerprint(JSON.stringify(p)), was = prev.mod[p.id]
        mod[p.id] = was?.h === h ? was : { at: now, h }
    }
    for (const id in prev.mod) if (!mod[id]) mod[id] = prev.mod[id].h ? { at: now, h: '' } : prev.mod[id]
    const moved = !!old && orderKey(old.pages.map(p => p.id)) !== orderKey(book.pages.map(p => p.id))
    return { ...prev, mod, orderAt: moved ? now : prev.orderAt }
}

export const dirtyPages = (s: JournalSync) => Object.keys(s.mod).filter(id => s.mod[id].h !== (s.base[id] ?? ''))
export const orderDirty = (s: JournalSync, pages: JournalPage[]) => s.orderBase !== orderKey(pages.map(p => p.id))
export const baseOrder = (pages: JournalPage[]) => orderKey(pages.map(p => p.id))

/** 兩份順序合成一份：照 main 的順序，只有 extra 有的插在它原本的前一頁後面 */
export function mergeOrder(main: string[], extra: string[]): string[] {
    const out = [...new Set(main)]
    extra.forEach((id, i) => {
        if (out.includes(id)) return
        const before = extra.slice(0, i).reverse().find(x => out.includes(x))
        out.splice(before ? out.indexOf(before) + 1 : out.length, 0, id)
    })
    return out
}

const readPage = (body: string): JournalPage | null => {
    try {
        const p = JSON.parse(body)
        return p && typeof p.id === 'string' && Array.isArray(p.items) ? p : null
    } catch { return null }
}

export interface Merged {
    pages: JournalPage[]
    sync: JournalSync
    /** 從雲端拿到新的內容，這台裝置的書變了 */
    changed: boolean
}

/** 這台裝置的一本（可能沒有）和雲端的一本合起來 */
export function mergeBooks(local: { pages: JournalPage[]; sync: JournalSync } | null, cloud: CloudBook): Merged {
    const sync: JournalSync = local ? { ...local.sync, mod: { ...local.sync.mod }, base: { ...local.sync.base } }
        : { born: '', mod: {}, base: {}, orderAt: '', orderBase: '' }
    const mine = new Map(local?.pages.map(p => [p.id, p])), result = new Map<string, JournalPage>()
    const alive = new Map(Object.entries(cloud.pages).flatMap(([id, c]) => { const p = c.body ? readPage(c.body) : null; return p ? [[id, p] as const] : [] }))
    const first = !Object.keys(sync.base).length && alive.size > 0
    const dates = new Set([...alive.values()].map(p => p.date).filter(Boolean)), cover = [...alive.values()].some(p => p.cover)
    let changed = false

    for (const id of new Set([...Object.keys(sync.mod), ...Object.keys(cloud.pages)])) {
        const L = sync.mod[id], C = cloud.pages[id], page = mine.get(id)
        // 只有這台有
        if (!C) {
            if (!page) { delete sync.mod[id]; delete sync.base[id]; continue }
            if (!first) { result.set(id, page); continue }
            // 兩台各開過一本：自動開好、還沒動過的那些頁不用重複
            const spare = page.cover ? cover && L.at === sync.born : !page.items.length && (!page.date || dates.has(page.date))
            if (spare) { delete sync.mod[id]; changed = true; continue }
            if (page.cover && cover) {
                const { cover: _, ...rest } = page, kept: JournalPage = { ...rest, name: '另一個封面' }
                result.set(id, kept)
                sync.mod[id] = { at: L.at, h: fingerprint(JSON.stringify(kept)) }
                changed = true
            } else result.set(id, page)
            continue
        }
        const theirs = alive.get(id), h = theirs ? fingerprint(C.body) : ''
        // 讀不懂的頁（新版 App 寫的）不要當成刪掉
        if (C.body && !theirs) { if (page) result.set(id, page); continue }
        const dirty = !!L && L.h !== (sync.base[id] ?? '')
        if (L && L.h !== h && dirty && L.at >= C.at) { if (page) result.set(id, page); continue }
        if (!L || L.h !== h) changed ||= !!(L?.h || h)
        sync.mod[id] = { at: C.at, h }
        sync.base[id] = h
        if (theirs) result.set(id, L?.h === h && page ? page : theirs)
    }

    const localIds = local?.pages.map(p => p.id) || [], localWins = !!local && !first && orderDirty(sync, local.pages) && sync.orderAt > cloud.orderAt
    const order = (localWins ? mergeOrder(localIds, cloud.order) : mergeOrder(cloud.order, localIds)).filter(id => result.has(id))
    const pages = mergeOrder(order, [...result.keys()]).map(id => result.get(id)!)
    // 第一次合起來時，只有這台有的日子照日期排進去
    if (first) for (const id of localIds) {
        const p = result.get(id), at = pages.findIndex(x => x.id === id)
        if (!p?.date || cloud.pages[id] || at < 0) continue
        pages.splice(at, 1)
        let to = -1
        pages.forEach((x, i) => { if (x.cover || (x.date && x.date <= p.date!)) to = i })
        pages.splice(to < 0 ? pages.length : to + 1, 0, p)
    }
    pages.sort((a, b) => Number(!!b.cover) - Number(!!a.cover))
    if (!localWins) sync.orderAt = cloud.orderAt
    sync.orderBase = orderKey(cloud.order)
    if (!changed && orderKey(pages.map(p => p.id)) !== orderKey(localIds)) changed = true
    return { pages, sync, changed }
}
