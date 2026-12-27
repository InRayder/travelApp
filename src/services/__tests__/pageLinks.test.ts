// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const cloud = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>(), user: { uid: 'zhe', name: '阿哲' } }))
vi.mock('../../utils/idb', () => {
    const rows = new Map<string, unknown>()
    const store = () => ({ getAll: () => [...rows.values()], put: (r: { id: string }) => rows.set(r.id, structuredClone(r)), delete: (id: string) => rows.delete(id) })
    return {
        openIdb: () => ({ read: async (_: string, f: (s: unknown) => unknown) => structuredClone(f(store())), write: async (_: string, f: (s: () => unknown) => void) => f(store) }),
        isQuotaError: () => false, keepStorage: () => {},
    }
})
vi.mock('../firebase', () => ({ isCloudConfigured: false, getFirebase: async () => ({ db: {} }) }))
vi.mock('firebase/firestore', () => {
    const at = (p: string) => ({ id: p.split('/').pop()!, data: () => cloud.docs.get(p) })
    return {
        doc: (_: unknown, ...p: string[]) => p.join('/'), collection: (_: unknown, p: string) => p, where: (...w: unknown[]) => w,
        query: (p: string, w: unknown[]) => ({ p, uid: w[2] }), Timestamp: { fromMillis: (n: number) => ({ toMillis: () => n }) },
        getDocFromServer: async (p: string) => at(p),
        getDocsFromServer: async (q: { p: string; uid: string }) => ({ docs: [...cloud.docs].filter(([k, d]) => k.split('/').length === 2 && k.startsWith(q.p) && d.uid === q.uid).map(([k]) => at(k)) }),
        runTransaction: async (_: unknown, f: (tx: unknown) => unknown) => f({ set: (p: string, d: Record<string, unknown>) => cloud.docs.set(p, d), delete: (p: string) => cloud.docs.delete(p) }),
    }
})
vi.mock('../../stores/auth', () => ({ useAuthStore: () => ({ user: null }) }))
vi.mock('../payProfile', () => ({ payProfile: { accounts: [] } }))
vi.mock('../../stores/tripList', () => ({ useTripListStore: () => ({ trips: [{ id: 't1' }, { id: 'broken' }] }), getTripStorageKey: (id: string) => `trip:${id}` }))
vi.mock('../cloudSync', () => ({ getCloudUser: () => cloud.user }))

import { capturePageLink, checkPage, clearPageLink, createLink, hoursLeft, deleteMyLinks, fetchLink, linkOf, linkUrl, loadLinks, pageLinks, pendingPage, stopLink, takeLink } from '../pageLinks'
import { addDraft, enableDraft, fingerprint, myPages, pageOf, pageStored, removePage, storePageData } from '../myPages'

const html = (n: string) => `<!doctype html><html><head><script type="application/json" id="easy-trip">${JSON.stringify({ format: 1, name: '比價', icon: 'wallet', needs: ['trip', 'cost'] })}</script></head><body>${n}</body></html>`
const look = { name: '我的比價', icon: 'star', color: '#DFE8F2', allow: [] }
const as = (uid: string, name: string) => { cloud.user = { uid, name } }
async function make(body: string) {
    const id = await addDraft(html(body))
    await enableDraft(id, look)
    return id
}
/** 朋友那台：看不到阿哲的頁面 */
async function friend() { for (const p of [...myPages.value]) await removePage(p.id); as('mei', '小美') }

describe('用連結給朋友', () => {
    beforeEach(async () => {
        for (const p of [...myPages.value]) await removePage(p.id)
        cloud.docs.clear()
        localStorage.clear()
        as('zhe', '阿哲')
        Object.assign(pageLinks, { uid: '', ready: false, list: [] })
        clearPageLink()
    })

    it('給出去的只有頁面，沒有自己記的東西；24 小時後失效', async () => {
        const id = await make('a')
        await storePageData(id, '{"secret":"我記的"}')
        const l = await createLink(pageOf(id)!)
        expect(JSON.stringify([...cloud.docs])).not.toContain('我記的')
        expect(l.code).toMatch(/^[a-z0-9]{24}$/)
        expect(hoursLeft(l)).toBe(24)
        expect(linkOf(id)?.code).toBe(l.code)
        vi.useFakeTimers({ now: Date.now() + 86400000 + 1000 })
        expect(linkOf(id)).toBeUndefined()
        expect(await fetchLink(l.code)).toBeNull()
        vi.useRealTimers()
    })
    it('朋友拿到的是草稿，不會自己同意資料；再開一次不會多一頁', async () => {
        const l = await createLink(pageOf(await make('a'))!)
        await friend()
        const got = (await fetchLink(l.code))!, to = await takeLink(got), id = to.split('/')[2]
        expect(to).toBe(`/pages/${id}/draft`)
        expect(pageOf(id)).toMatchObject({ on: false, allow: [], cur: null, draft: { source: 'share' }, from: { trip: 'link', by: '阿哲' } })
        expect(await takeLink(got)).toBe(to)
        await enableDraft(id, look)
        expect(await takeLink(got)).toBe(`/pages/${id}`)
        expect(myPages.value).toHaveLength(1)
    })
    it('同一頁做新的連結，舊的就失效', async () => {
        const id = await make('a'), one = await createLink(pageOf(id)!), two = await createLink(pageOf(id)!)
        expect(await fetchLink(one.code)).toBeNull()
        expect((await fetchLink(two.code))?.page).toBe(id)
        expect(pageLinks.list.map(l => l.code)).toEqual([two.code])
    })
    it('朋友打開新版的連結：更新原本那一頁，同意和紀錄都還在', async () => {
        const l = await createLink(pageOf(await make('a'))!)
        await friend()
        const id = (await takeLink((await fetchLink(l.code))!)).split('/')[2]
        await enableDraft(id, { ...look, allow: ['trip'] })
        await storePageData(id, '{"n":1}')
        const code = 'n'.repeat(24), hash = await fingerprint(html('b'))
        cloud.docs.set(`pageLinks/${code}`, { ...cloud.docs.get(`pageLinks/${l.code}`), hash })
        cloud.docs.set(`pageLinks/${code}/code/body`, { body: html('b') })
        expect(await takeLink((await fetchLink(code))!)).toBe(`/pages/${id}/draft`)
        expect(pageOf(id)).toMatchObject({ on: true, allow: ['trip'], draft: { hash } })
        expect(pageStored(id)).toEqual({ n: 1 })
        expect(myPages.value).toHaveLength(1)
    })
    it('收回、刪帳號：雲端都清乾淨', async () => {
        const id = await make('a')
        await stopLink(await createLink(pageOf(id)!))
        expect(cloud.docs.size).toBe(0)
        await createLink(pageOf(id)!)
        await deleteMyLinks('zhe')
        expect(cloud.docs.size).toBe(0)
    })
    it('讀做過的連結時，順便清掉過期的；別人的不會列', async () => {
        const l = await createLink(pageOf(await make('a'))!), base = cloud.docs.get(`pageLinks/${l.code}`)!
        cloud.docs.set(`pageLinks/${'o'.repeat(24)}`, { ...base, expiresAt: { toMillis: () => 1 } })
        cloud.docs.set(`pageLinks/${'m'.repeat(24)}`, { ...base, uid: 'mei' })
        pageLinks.list = []
        await loadLinks()
        expect(pageLinks.list.map(x => x.code)).toEqual([l.code])
        expect(cloud.docs.has(`pageLinks/${'o'.repeat(24)}`)).toBe(false)
        expect(cloud.docs.has(`pageLinks/${'m'.repeat(24)}`)).toBe(true)
    })
    it('程式碼被換過、和指紋對不上就不拿', async () => {
        const l = await createLink(pageOf(await make('a'))!)
        cloud.docs.set(`pageLinks/${l.code}/code/body`, { body: html('壞的') })
        await friend()
        await expect(takeLink(l)).rejects.toThrow('不完整')
        expect(myPages.value).toHaveLength(0)
    })
    it('做連結前找得到行程裡的名字；行程資料壞掉也不會卡住', async () => {
        localStorage.setItem('trip:t1', JSON.stringify({ travelerNames: { a: '小美' } }))
        localStorage.setItem('trip:broken', '{壞')
        expect(await checkPage(pageOf(await make('給小美和阿哲'))!)).toEqual([{ kind: '你的名字', text: '阿哲' }, { kind: '旅伴名字', text: '小美' }])
        expect(await checkPage(pageOf(await make('乾淨'))!)).toEqual([])
    })
    it('打開連結：記下來並從網址拿掉；網址不完整也會說不能用', async () => {
        const url = new URL(linkUrl('a'.repeat(24)))
        history.replaceState(null, '', url.pathname + url.search)
        capturePageLink()
        expect(pendingPage.code).toBe('a'.repeat(24))
        expect(location.search).not.toContain('page=')
        history.replaceState(null, '', '/?page=<b>')
        capturePageLink()
        expect(pendingPage.code).toBe('x')
        expect(await fetchLink('x')).toBeNull()
    })
})
