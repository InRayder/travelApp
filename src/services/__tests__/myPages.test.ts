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

import { activePages, addDraft, changePage, dropDraft, enableDraft, markClosed, markOpen, myPages, newDrafts, pageCode, pageOf, pagesState, pageStored, removePage, restoreVersion, storePageData, wasStuck } from '../myPages'
// @ts-expect-error 伺服器的程式沒有型別
import { savePageDraft } from '../../../api/_lib/pageDrafts.js'
import { PAGE_LIMITS } from '../../../shared/pageSpec'

const html = (n: string, needs: string[] = ['trip']) => `<!doctype html><html><head><script type="application/json" id="easy-trip">${JSON.stringify({ format: 1, name: '集章', icon: 'stamp', needs })}</script></head><body>${n}</body></html>`
const look = { name: '我的集章', icon: 'star', color: '#DFE8F2' }

describe('我的頁面', () => {
    beforeEach(async () => { for (const p of [...myPages.value]) await removePage(p.id) })

    it('貼上先是草稿，啟用才進選單；沒要過的資料不能同意', async () => {
        const id = await addDraft('```html\n' + html('第一版') + '\n```')
        expect(pageOf(id)).toMatchObject({ name: '集章', on: false, cur: null, allow: [] })
        expect(activePages.value).toEqual([])
        await enableDraft(id, { ...look, allow: ['trip', 'cost'] })
        expect(activePages.value[0]).toMatchObject({ id, name: '我的集章', allow: ['trip'], draft: null })
        expect(await pageCode(id, pageOf(id)!.cur!.hash)).toBe(html('第一版'))
    })
    it('新版要重新看過；舊版留 3 份，可以換回去，資料同意不會變多', async () => {
        const id = await addDraft(html('v0'))
        await enableDraft(id, { ...look, allow: ['trip'] })
        const first = pageOf(id)!.cur!.hash
        await expect(addDraft(html('v0'), id)).rejects.toThrow('一模一樣')
        await addDraft(html('v1', ['trip', 'cost']), id)
        expect(pageOf(id)).toMatchObject({ on: true, allow: ['trip'], cur: { hash: first } })
        await enableDraft(id, { ...look, allow: ['trip', 'cost'] })
        await restoreVersion(id, first)
        expect(pageOf(id)).toMatchObject({ allow: ['trip'], cur: { hash: first } })
        for (let i = 2; i < 7; i++) { await addDraft(html(`v${i}`), id); await enableDraft(id, { ...look, allow: [] }) }
        expect(pageOf(id)!.old).toHaveLength(PAGE_LIMITS.old)
        // 用不到的程式碼清掉：1 份設定＋現在這版＋3 份舊版
        expect(pagesState.docs.size).toBe(5)
    })
    it('Claude 放的草稿只提醒一次；看過以後被換掉就不能直接啟用', async () => {
        await addDraft(html('自己貼的'))
        const id = await addDraft(html('Claude 做的'), undefined, 'claude'), seen = pageOf(id)!.draft!.hash
        expect(newDrafts().map(p => p.id)).toEqual([id])
        expect(newDrafts()).toEqual([])
        await addDraft(html('又改了'), id, 'claude')
        await expect(enableDraft(id, { ...look, allow: [], hash: seen })).rejects.toThrow('換成新的')
        expect(pageOf(id)!.cur).toBeNull()
        expect(newDrafts().map(p => p.id)).toEqual([id])
    })
    it('連接器寫進雲端的草稿，App 讀得懂也能啟用', async () => {
        const cloud = new Map<string, { at: string; body: string }>()
        const doc = (path: string) => ({ path, id: path.split('/').pop()!, get: async () => ({ data: () => cloud.get(path) }) })
        const db = {
            doc, collection: () => ({ listDocuments: async () => [...cloud.keys()].map(doc) }),
            runTransaction: (f: (tx: unknown) => unknown) => f({ get: (r: ReturnType<typeof doc>) => r.get(), set: (r: { path: string }, d: { at: string; body: string }) => { cloud.set(r.path, d) } }),
        }
        const r = await savePageDraft(db, 'me', { html: html('Claude 做的') }, Date.now(), null) as { id: string }
        for (const [path, d] of cloud) pagesState.docs.set(path.split('/').pop()!, d.body)
        const draft = pageOf(r.id)!.draft!
        expect(await pageCode(r.id, draft.hash)).toBe(html('Claude 做的'))
        await enableDraft(r.id, { ...look, allow: ['trip'], hash: draft.hash })
        expect(activePages.value.map(p => p.id)).toContain(r.id)
    })
    it('不要草稿：新的整頁不留，已啟用的繼續用舊版', async () => {
        const id = await addDraft(html('a'))
        await dropDraft(id)
        expect(pagesState.docs.size).toBe(0)
        const b = await addDraft(html('b'))
        await enableDraft(b, { ...look, allow: [] })
        await addDraft(html('c'), b)
        await dropDraft(b)
        expect(pageOf(b)).toMatchObject({ on: true, draft: null })
    })
    it('還沒啟用的草稿可以換成改好的，還是同一頁', async () => {
        const id = await addDraft(html('有錯'))
        await addDraft(html('改好了').replace('集章', '新名字'), id)
        expect(myPages.value).toHaveLength(1)
        expect(pageOf(id)).toMatchObject({ name: '新名字', cur: null })
        expect(await pageCode(id, pageOf(id)!.draft!.hash)).toContain('改好了')
        expect(pagesState.docs.size).toBe(2)
    })
    it('頁面存的東西和程式分開；停用留著，刪除才清掉', async () => {
        const id = await addDraft(html('a'))
        await enableDraft(id, { ...look, allow: [] })
        await storePageData(id, '{"got":[1]}')
        await changePage(id, { on: false })
        expect(pageStored(id)).toEqual({ got: [1] })
        await removePage(id)
        expect(pageStored(id)).toBeNull()
    })
    it('程式碼和指紋對不上就不給', async () => {
        const id = await addDraft(html('a')), hash = pageOf(id)!.draft!.hash
        pagesState.docs.set(`${id}.${hash}`, html('被換掉'))
        expect(await pageCode(id, hash)).toBe('')
    })
    it('記得上次卡住的是哪一頁', () => {
        markOpen('p_abc123')
        expect(wasStuck('p_abc123')).toBe(true)
        expect(wasStuck('p_other1')).toBe(false)
        markClosed()
        expect(wasStuck('p_abc123')).toBe(false)
    })
})
