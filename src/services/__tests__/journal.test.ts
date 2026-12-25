// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** 最小的 IndexedDB：手札用到的 get、getAll(index)、put、delete */
const stores: Record<string, Map<string, any>> = { books: new Map(), files: new Map() }
let failWith: { name: string } | null = null
const req = (result: unknown) => { const r: any = { result }; setTimeout(() => r.onsuccess?.()); return r }
const store = (n: string) => ({
    getAllKeys: () => req([...stores[n].keys()]),
    get: (k: string) => req(stores[n].get(k)),
    index: () => ({ getAll: (trip: string) => req([...stores[n].values()].filter(r => r.tripId === trip)) }),
    put: (v: any) => { if (!failWith) stores[n].set(n === 'books' ? v.tripId : v.key, v) },
    delete: (k: string) => { stores[n].delete(k) },
})
vi.stubGlobal('indexedDB', { open: () => req({ transaction: () => {
    const tx: any = { error: failWith, objectStore: store }
    setTimeout(() => (failWith ? tx.onabort?.() : tx.oncomplete?.()))
    return tx
} }) })

import { claimJournals, deleteJournal, deleteMyJournals, hasJournal, journalDone, journalId, loadJournal, markSeen, moveJournal, saveBook, saveJournalFile, seenMaterials } from '../journal'
import type { JournalBook } from '../../utils/journal'

const book = (tripId: string, file = 'f1') => ({ tripId, v: 1, updatedAt: '', pages: [{ id: 'p', name: '封面', paper: 'dot', items: [{ id: 'i', t: 'photo', file, cap: '', frame: 'pola', x: 1, y: 1, s: 1, r: 0 }] }] }) as JournalBook

beforeEach(() => { stores.books.clear(); stores.files.clear(); failWith = null; localStorage.clear() })

describe('手札存在這台裝置', () => {
    it('存了讀得回來；沒用到的照片會清掉', async () => {
        await saveJournalFile('t1', 'f1', 'data:1')
        await saveJournalFile('t1', 'old', 'data:2')
        await saveBook(book('t1'))
        const got = await loadJournal('t1')
        expect(got.book?.pages[0].items).toHaveLength(1)
        expect([...got.files]).toEqual([['f1', 'data:1']])
        expect([...stores.files.keys()]).toEqual(['t1/f1'])
        expect(await hasJournal('t1')).toBe(true)
        expect(await hasJournal('t2')).toBe(false)
    })
    it('之前貼的阿琵，打開時在原地換成貼紙', async () => {
        const b = book('t1')
        b.pages[0].items.push({ id: 'a', t: 'ap', art: 'station', x: 360, y: 680, s: 1.5, r: 2 })
        await saveBook(b)
        const items = (await loadJournal('t1')).book!.pages[0].items
        expect(items.map(i => i.t)).toEqual(['photo', 'icon'])
        expect(items[1]).toMatchObject({ id: 'a', art: 'station', x: 360, y: 680, r: 2 })
    })
    it('行程換了 id（上傳、取消同步），手札跟著走', async () => {
        await saveJournalFile('a', 'f1', 'data:1')
        await saveBook(book('a'))
        markSeen('a', ['x'])
        await moveJournal('a', 'b')
        expect(await hasJournal('a')).toBe(false)
        const got = await loadJournal('b')
        expect(got.book?.tripId).toBe('b')
        expect(got.files.get('f1')).toBe('data:1')
        expect([...seenMaterials('b')]).toEqual(['x'])
        expect(stores.files.size).toBe(1)
    })
    it('刪行程時只刪那一趟的', async () => {
        for (const t of ['a', 'b']) { await saveJournalFile(t, 'f1', 'd'); await saveBook(book(t)) }
        await deleteJournal('a')
        expect([...stores.books.keys()]).toEqual(['b'])
        expect([...stores.files.keys()]).toEqual(['b/f1'])
    })
    it('同一趟、不同帳號各有一本：看不到、改不到、也刪不到別人的', async () => {
        const a = journalId('t', 'ann'), b = journalId('t', 'bob')
        await saveJournalFile(a, 'f1', 'ann')
        await saveBook(book(a))
        expect(await hasJournal(b)).toBe(false)
        expect((await loadJournal(b)).book).toBeNull()
        await saveJournalFile(b, 'f1', 'bob')
        await saveBook(book(b))
        expect((await loadJournal(a)).files.get('f1')).toBe('ann')
        await deleteJournal(b)
        expect(await hasJournal(a)).toBe(true)
        expect((await loadJournal(a)).files.get('f1')).toBe('ann')
    })
    it('以前沒記帳號的手札，歸給第一個登入的帳號，照片和看過的紀錄都在', async () => {
        await saveJournalFile('old', 'f1', 'data:1')
        await saveBook(book('old'))
        markSeen('old', ['x'])
        await claimJournals(['old', 'none'], 'cat')
        const mine = journalId('old', 'cat')
        const got = await loadJournal(mine)
        expect(got.book?.tripId).toBe(mine)
        expect(got.files.get('f1')).toBe('data:1')
        expect([...seenMaterials(mine)]).toEqual(['x'])
        expect(await hasJournal(journalId('old', 'dan'))).toBe(false)
        expect([...stores.books.keys()]).toEqual([mine])
    })
    it('舊手札同時被好幾個地方讀，也只搬一次；沒先登入搬過，打開時也會搬', async () => {
        await saveJournalFile('old2', 'f1', 'data:1')
        await saveBook(book('old2'))
        const id = journalId('old2', 'eve')
        const [has, got] = await Promise.all([hasJournal(id), loadJournal(id), journalDone(id)])
        expect(has).toBe(true)
        expect(got.files.get('f1')).toBe('data:1')
        expect(stores.files.size).toBe(1)
    })
    it('刪除帳號：只刪這個帳號的，本機行程和別人的留著', async () => {
        for (const id of [journalId('t', 'u1'), journalId('t', 'u12'), 'local']) { await saveJournalFile(id, 'f1', 'd'); await saveBook(book(id)); markSeen(id, ['x']) }
        await deleteMyJournals('u1')
        expect([...stores.books.keys()]).toEqual(['u12:t', 'local'])
        expect([...stores.files.keys()]).toEqual(['u12:t/f1', 'local/f1'])
        expect(seenMaterials('u1:t').size).toBe(0)
        expect(seenMaterials('u12:t').size).toBe(1)
    })
    it('空間不夠時講清楚', async () => {
        failWith = { name: 'QuotaExceededError' }
        await expect(saveBook(book('a'))).rejects.toThrow('空間不夠')
    })
    it('看過的素材記得起來，資料壞掉就當沒看過', () => {
        markSeen('t', ['a', 'b'])
        markSeen('t', ['b', 'c'])
        expect([...seenMaterials('t')]).toEqual(['a', 'b', 'c'])
        localStorage.setItem('easy_trip_journal_seen_v1:t', '{')
        expect(seenMaterials('t').size).toBe(0)
    })
})
