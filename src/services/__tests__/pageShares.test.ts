// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const cloud = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>(), user: { uid: 'me', name: '我' } }))
vi.mock('../../utils/idb', () => {
    const rows = new Map<string, unknown>()
    const store = () => ({ getAll: () => [...rows.values()], put: (r: { id: string }) => rows.set(r.id, structuredClone(r)), delete: (id: string) => rows.delete(id) })
    return {
        openIdb: () => ({ read: async (_: string, f: (s: unknown) => unknown) => structuredClone(f(store())), write: async (_: string, f: (s: () => unknown) => void) => f(store) }),
        isQuotaError: () => false, keepStorage: () => {},
    }
})
vi.mock('../firebase', () => ({ isCloudConfigured: false, getFirebase: async () => ({ db: {} }) }))
vi.mock('firebase/firestore', () => ({
    doc: (_: unknown, ...p: string[]) => p.join('/'),
    getDoc: async (p: string) => ({ data: () => cloud.docs.get(p) }),
    runTransaction: async (_: unknown, f: (tx: unknown) => unknown) => f({ set: (p: string, d: Record<string, unknown>) => cloud.docs.set(p, d), delete: (p: string) => cloud.docs.delete(p) }),
}))
vi.mock('../../stores/auth', () => ({ useAuthStore: () => ({ user: null }) }))
vi.mock('../../stores/tripList', () => ({ useTripListStore: () => ({ trips: [{ id: 't1', role: 'member' }] }) }))
vi.mock('../../stores/trip', () => ({ useTripStore: () => ({ isArchived: false }) }))
vi.mock('../cloudSync', async () => ({ getCloudUser: () => cloud.user, syncState: (await import('vue')).reactive({ tripId: 't1', members: [{ uid: 'me' }, { uid: 'mei' }] }) }))
vi.mock('../ideaPool', () => ({ myCommentName: () => '阿哲', voterName: (id: string) => id === 'mei' ? '小美' : '旅伴' }))

import { listedShares, MAX_SHARES, newShares, pageShares, readShare, shareOfMine, sharePage, shareUpdate, sharerName, takeShare, takenFrom, withdrawShare } from '../pageShares'
import { addDraft, dropDraft, enableDraft, fingerprint, myPages, pageOf, pagesState, pageStored, removePage, storePageData } from '../myPages'

const html = (n: string) => `<!doctype html><html><head><script type="application/json" id="easy-trip">${JSON.stringify({ format: 1, name: '比價', icon: 'wallet', needs: ['trip', 'cost'] })}</script></head><body>${n}</body></html>`
const look = { name: '我的比價', icon: 'star', color: '#DFE8F2' }
/** 雲端上這趟的分享 → 畫面上的清單（平常由 onSnapshot 做） */
const pull = () => { pageShares.list = [...cloud.docs].flatMap(([p, d]) => p.startsWith('trips/t1/pages/') ? readShare(p.split('/').pop()!, d) || [] : []) }
async function fromMei(body: string, id = 'p_meimei') {
    const hash = await fingerprint(body)
    cloud.docs.set(`trips/t1/pages/${id}`, { v: 1, uid: 'mei', by: '小美', name: '藥妝', desc: '', icon: 'heart', color: '#F4DCE0', needs: ['trip', 'cost'], format: 1, hash, size: 1, at: '2026' })
    cloud.docs.set(`trips/t1/pageCode/${id}`, { v: 1, uid: 'mei', hash, body })
    pull()
    return pageShares.list.find(s => s.id === id)!
}

describe('分享頁面給旅伴', () => {
    beforeEach(async () => {
        for (const p of [...myPages.value]) await removePage(p.id)
        cloud.docs.clear()
        localStorage.clear()
        pagesState.loaded = true
        Object.assign(pageShares, { tripId: 't1', list: [], ready: true })
    })

    it('分享出去的只有頁面，沒有自己記的東西；收回就清掉', async () => {
        const id = await addDraft(html('a'))
        await enableDraft(id, { ...look, allow: ['trip'] })
        await storePageData(id, '{"secret":"我記的"}')
        await sharePage(pageOf(id)!)
        pull()
        expect(JSON.stringify([...cloud.docs])).not.toContain('我記的')
        expect(cloud.docs.size).toBe(2)
        expect(shareOfMine(id)).toMatchObject({ name: '我的比價', by: '阿哲', needs: ['trip', 'cost'] })
        expect(listedShares.value).toEqual([])
        await withdrawShare(shareOfMine(id)!)
        expect(cloud.docs.size).toBe(0)
    })
    it('原本那頁刪掉後，還找得到自己的分享來收回', async () => {
        const id = await addDraft(html('a'))
        await enableDraft(id, { ...look, allow: [] })
        await sharePage(pageOf(id)!)
        pull()
        await removePage(id)
        expect(listedShares.value.map(s => s.id)).toEqual([id])
    })
    it('拿來先是草稿，不會自己同意資料；記的東西是空的', async () => {
        const s = await fromMei(html('v1')), id = await takeShare(s)
        expect(id).not.toBe(s.id)
        expect(pageOf(id)).toMatchObject({ name: '藥妝', icon: 'heart', on: false, allow: [], cur: null, draft: { source: 'share' }, from: { trip: 't1', id: s.id, uid: 'mei', by: '小美' } })
        expect(pageStored(id)).toBeNull()
        await dropDraft(id)
        expect(takenFrom(s)).toBeUndefined()
    })
    it('對方出新版才提醒；換版後紀錄和同意還在；不要新版就不再提醒', async () => {
        const id = await takeShare(await fromMei(html('v1')))
        await enableDraft(id, { ...look, allow: ['trip'] })
        await storePageData(id, '{"mine":1}')
        expect(shareUpdate(pageOf(id)!)).toBeUndefined()
        const v2 = await fromMei(html('v2'))
        expect(shareUpdate(pageOf(id)!)?.hash).toBe(v2.hash)
        expect(await takeShare(v2)).toBe(id)
        expect(pageOf(id)).toMatchObject({ on: true, allow: ['trip'], cur: { source: 'share' }, draft: { hash: v2.hash } })
        expect(pageStored(id)).toEqual({ mine: 1 })
        await dropDraft(id)
        expect(shareUpdate(pageOf(id)!)).toBeUndefined()
    })
    it('程式和指紋對不上就不收', async () => {
        const s = await fromMei(html('v1'))
        cloud.docs.get(`trips/t1/pageCode/${s.id}`)!.body = html('被換掉')
        await expect(takeShare(s)).rejects.toThrow('再試')
        expect(myPages.value).toEqual([])
    })
    it('亂寫的資料不會進到畫面', () => {
        const ok = { uid: 'mei', hash: 'a'.repeat(32), name: 'x'.repeat(99), icon: 'evil"', color: 'url(x)', needs: ['trip', 'secret'] }
        expect(readShare('p_meimei', ok)).toMatchObject({ icon: 'star', needs: ['trip'], source: 'share' })
        expect(readShare('p_meimei', ok)!.color).toMatch(/^#/)
        expect(readShare('../x', ok)).toBeNull()
        expect(readShare('p_meimei', { ...ok, hash: 'x' })).toBeNull()
    })
    it('新的分享只說一次；自己的、拿過的不說；超過上限不能再分享', async () => {
        await fromMei(html('v1'))
        expect(newShares().map(sharerName)).toEqual(['小美'])
        expect(newShares()).toEqual([])
        const s = await fromMei(html('v2'))
        await takeShare(s)
        expect(newShares()).toEqual([])
        for (let i = 0; i < MAX_SHARES; i++) await fromMei(html('v1'), `p_meimei${i}`)
        const id = await addDraft(html('mine'))
        await enableDraft(id, { ...look, allow: [] })
        await expect(sharePage(pageOf(id)!)).rejects.toThrow('最多')
    })
})
