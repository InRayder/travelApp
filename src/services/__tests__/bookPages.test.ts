// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../utils/idb', () => {
    const rows = new Map<string, unknown>()
    const store = () => ({ getAll: () => [...rows.values()], put: (r: { id: string }) => rows.set(r.id, structuredClone(r)), delete: (id: string) => rows.delete(id) })
    return {
        openIdb: () => ({ read: async (_: string, f: (s: unknown) => unknown) => structuredClone(f(store())), write: async (_: string, f: (s: () => unknown) => void) => f(store) }),
        isQuotaError: () => false, keepStorage: () => {},
    }
})
vi.mock('../firebase', () => ({ isCloudConfigured: false, getFirebase: vi.fn() }))
vi.mock('../../stores/auth', () => ({ useAuthStore: () => ({ user: null }) }))

import { addBookDraft, allBookPages, bookPagesOf, dropBookDraft, dropTripPages, moveTripPages, newBookDrafts, removeBookPage, useBookDraft as acceptDraft } from '../bookPages'
import { bookPrefs, saveBook } from '../booklet'
import { myPages, pagesState } from '../myPages'
// @ts-expect-error 伺服器的程式沒有型別
import { saveBookPageDraft } from '../../../api/_lib/bookPageDrafts.js'
import { BOOK_PAGE_LIMITS } from '../../../shared/bookPage'

const json = (text: string) => JSON.stringify({ name: '尋寶', blocks: [{ type: 'text', text }] })
const draftOf = (id: string) => allBookPages.value.find(p => p.id === id)?.draft

describe('口袋書裡 Claude 做的頁', () => {
    beforeEach(async () => { for (const p of [...allBookPages.value]) await removeBookPage(p.id); localStorage.clear() })

    it('先是草稿，看過才算；不會跑進「我的頁面」', async () => {
        const id = await addBookDraft(json('第一版'), 't1')
        expect(bookPagesOf('t1')).toMatchObject([{ id, cur: null }])
        expect(bookPagesOf('t2')).toEqual([])
        expect(myPages.value).toEqual([])
        const seen = draftOf(id)!.at
        await new Promise(r => setTimeout(r, 5))
        await addBookDraft(json('第二版'), 't1', id)
        await expect(acceptDraft(id, seen)).rejects.toThrow('換成新的')
        await acceptDraft(id, draftOf(id)!.at)
        expect(bookPagesOf('t1')[0]).toMatchObject({ draft: null, cur: { page: { blocks: [{ text: '第二版' }] } } })
        await expect(addBookDraft(json('第二版'), 't1', id)).rejects.toThrow('一模一樣')
    })
    it('不要新的那版，舊的還在；沒用過的整頁刪掉', async () => {
        const id = await addBookDraft(json('a'), 't1')
        await acceptDraft(id, draftOf(id)!.at)
        await addBookDraft(json('b'), 't1', id)
        await dropBookDraft(id)
        expect(bookPagesOf('t1')).toMatchObject([{ draft: null, cur: { page: { blocks: [{ text: 'a' }] } } }])
        const other = await addBookDraft(json('c'), 't1')
        await dropBookDraft(other)
        expect(bookPagesOf('t1')).toHaveLength(1)
    })
    it('行程換編號時跟著搬，刪掉行程就一起刪；一趟有上限', async () => {
        const id = await addBookDraft(json('a'), 't1')
        saveBook('t1', { pages: [id] })
        await moveTripPages('t1', 't9')
        expect([bookPagesOf('t1').length, bookPagesOf('t9').length, bookPrefs('t9').pages]).toEqual([0, 1, [id]])
        for (let i = 1; i < BOOK_PAGE_LIMITS.pages; i++) await addBookDraft(json(`${i}`), 't9')
        await expect(addBookDraft(json('多的'), 't9')).rejects.toThrow('最多')
        await dropTripPages('t9')
        expect(pagesState.docs.size).toBe(0)
    })
    it('伺服器存的草稿 App 讀得懂，只提醒一次；自己貼的不提醒', async () => {
        await addBookDraft(json('自己貼的'), 't1')
        let saved = { id: '', body: '' }
        const db = {
            collection: () => ({ listDocuments: async () => [] }),
            doc: (path: string) => ({ id: path.split('/').pop() }),
            runTransaction: (fn: (tx: unknown) => unknown) => fn({ get: async () => ({ data: () => undefined }), set: (r: { id: string }, d: { body: string }) => { saved = { id: r.id, body: d.body } } }),
        }
        const r = await saveBookPageDraft(db, 'amy', { tripId: 't1', page: JSON.parse(json('Claude 做的')) }, Date.now(), 'now')
        pagesState.docs.set(saved.id, saved.body)
        expect(newBookDrafts().map(p => p.id)).toEqual([r.id])
        expect(newBookDrafts()).toEqual([])
        await acceptDraft(r.id, draftOf(r.id)!.at)
        expect(bookPagesOf('t1').find(p => p.id === r.id)?.cur).toMatchObject({ source: 'claude' })
    })
})
