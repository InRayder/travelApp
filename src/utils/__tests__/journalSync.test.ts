import { describe, expect, it } from 'vitest'
import type { JournalBook, JournalPage } from '../journal'
import { dirtyPages, mergeBooks, mergeOrder, trackPages, type CloudBook, type JournalSync } from '../journalSync'

const T = (n: number) => `2027-01-04T00:00:${String(n).padStart(2, '0')}.000Z`
const page = (id: string, words = '', o: Partial<JournalPage> = {}): JournalPage => ({ id, name: id, paper: 'dot', items: words ? [{ id: `i-${id}`, t: 'text', text: words, font: 'hand', color: '#000', size: 40, bg: '', x: 1, y: 1, s: 1, r: 0 }] : [], ...o })
const cover = (id: string, words = '封面') => page(id, words, { cover: true, paper: 'c-navy' })
type Local = { pages: JournalPage[]; sync: JournalSync }
const book = (pages: JournalPage[], at = T(0)): JournalBook => ({ tripId: 'u:t', v: 1, pages, updatedAt: at })
const make = (pages: JournalPage[], at: string): Local => ({ pages, sync: trackPages(book(pages), undefined, at) })
const edit = (l: Local, pages: JournalPage[], at: string): Local => ({ pages, sync: trackPages(book(pages), { ...book(l.pages), sync: l.sync }, at) })
/** 全部送上雲端後的樣子 */
const cloudOf = (l: Local): CloudBook => ({
    order: l.pages.map(p => p.id), orderAt: l.sync.orderAt, files: [],
    pages: Object.fromEntries(Object.entries(l.sync.mod).map(([id, m]) => { const p = l.pages.find(x => x.id === id); return [id, { at: m.at, body: p ? JSON.stringify(p) : '' }] })),
})
const words = (l: { pages: JournalPage[] }) => l.pages.map(p => `${p.id}:${p.items.map(i => (i.t === 'text' ? i.text : i.t)).join()}`)
const start = () => { const a = make([cover('c'), page('p1', '一'), page('p2', '二')], T(1)), cloud = cloudOf(a), m = mergeBooks(null, cloud); return { cloud, b: { pages: m.pages, sync: m.sync } as Local, a: mergeBooks(a, cloud) as Local } }

describe('手札兩台裝置合在一起', () => {
    it('新的裝置拿到整本，而且不用再送', () => {
        const { b } = start()
        expect(words(b)).toEqual(['c:封面', 'p1:一', 'p2:二'])
        expect(dirtyPages(b.sync)).toEqual([])
    })
    it('兩台改不同頁：都留著', () => {
        const { a, b } = start()
        const a2 = edit(a, [a.pages[0], page('p1', 'A 改'), a.pages[2]], T(5)), b2 = edit(b, [b.pages[0], b.pages[1], page('p2', 'B 改')], T(6))
        const m = mergeBooks(b2, cloudOf(a2))
        expect(words(m)).toEqual(['c:封面', 'p1:A 改', 'p2:B 改'])
        expect(m.changed).toBe(true)
        expect(dirtyPages(m.sync)).toEqual(['p2'])
    })
    it('兩台改同一頁：留比較晚改的', () => {
        const { a, b } = start()
        const a2 = edit(a, [a.pages[0], page('p1', '早'), a.pages[2]], T(5)), b2 = edit(b, [b.pages[0], page('p1', '晚'), b.pages[2]], T(6))
        expect(words(mergeBooks(b2, cloudOf(a2)))[1]).toBe('p1:晚')
        expect(words(mergeBooks(a2, cloudOf(b2)))[1]).toBe('p1:晚')
    })
    it('刪掉的頁兩邊都消失；刪掉以後別台又改了就救回來', () => {
        const { a, b } = start()
        const gone = edit(a, [a.pages[0], a.pages[2]], T(5))
        expect(words(mergeBooks(b, cloudOf(gone)))).toEqual(['c:封面', 'p2:二'])
        const b2 = edit(b, [b.pages[0], page('p1', '還要'), b.pages[2]], T(6)), m = mergeBooks(b2, cloudOf(gone))
        expect(words(m)).toEqual(['c:封面', 'p1:還要', 'p2:二'])
    })
    it('換過順序、加過頁都帶得過去', () => {
        const { a, b } = start()
        const a2 = edit(a, [a.pages[0], a.pages[2], page('new', '新'), a.pages[1]], T(5))
        expect(mergeBooks(b, cloudOf(a2)).pages.map(p => p.id)).toEqual(['c', 'p2', 'new', 'p1'])
        const b2 = edit(b, [...b.pages, page('mine', '我的')], T(6))
        expect(new Set(mergeBooks(b2, cloudOf(a2)).pages.map(p => p.id))).toEqual(new Set(['c', 'p2', 'new', 'p1', 'mine']))
        expect(mergeOrder(['a', 'b', 'c'], ['a', 'x', 'c', 'y'])).toEqual(['a', 'x', 'b', 'c', 'y'])
    })
    it('兩台各開過一本：沒動過的封面和空白頁不重複，貼過東西的照日期排進去', () => {
        const a = make([cover('ca'), page('a1', '海', { date: '2027-01-04' }), page('a2', '', { date: '2027-01-05' })], T(1))
        const b0 = make([cover('cb'), page('b1', '', { date: '2027-01-04' }), page('b2', '', { date: '2027-01-05' })], T(2))
        const b = edit(b0, [b0.pages[0], page('b1', '山', { date: '2027-01-04' }), b0.pages[2]], T(3))
        expect(words(mergeBooks(b, cloudOf(a)))).toEqual(['ca:封面', 'a1:海', 'b1:山', 'a2:'])
        // 兩邊封面都改過：後來的那張留成一般的頁
        const c = edit(b0, [cover('cb', '我的封面'), ...b0.pages.slice(1)], T(4)), m = mergeBooks(c, cloudOf(a))
        expect(m.pages.filter(p => p.cover).map(p => p.id)).toEqual(['ca'])
        expect(m.pages.find(p => p.id === 'cb')!.name).toBe('另一個封面')
    })
    it('有同步功能以前就有的手札，每一頁都會送；讀不懂的頁不會被當成刪掉', () => {
        const old = book([cover('c'), page('p1', '舊')], T(9)), sync = trackPages(old, old, T(20))
        expect(dirtyPages(sync)).toEqual(['c', 'p1'])
        expect(sync.mod.p1.at).toBe(T(9))
        const { a } = start(), cloud = cloudOf(a)
        cloud.pages.p1 = { at: T(30), body: '{"v":9}' }
        expect(words(mergeBooks(a, cloud))).toContain('p1:一')
    })
})
