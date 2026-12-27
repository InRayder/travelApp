// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const cloud = vi.hoisted(() => ({ docs: new Map<string, Record<string, unknown>>(), user: { uid: 'zhe', name: '阿哲' } }))
vi.mock('../firebase', () => ({ isCloudConfigured: false, getFirebase: async () => ({ db: {} }) }))
vi.mock('firebase/firestore', () => {
    const at = (p: string) => ({ id: p.split('/').pop()!, data: () => cloud.docs.get(p) })
    return {
        doc: (_: unknown, ...p: string[]) => p.join('/'), collection: (_: unknown, p: string) => p, where: (...w: unknown[]) => w, query: (p: string, w: unknown[]) => ({ p, uid: w[2] }),
        Timestamp: { fromMillis: (n: number) => ({ toMillis: () => n }) }, getDocFromServer: async (p: string) => at(p),
        getDocsFromServer: async (q: { p: string; uid: string }) => ({ docs: [...cloud.docs].filter(([k, d]) => k.startsWith(q.p) && d.uid === q.uid).map(([k]) => at(k)) }),
        runTransaction: async (_: unknown, f: (tx: unknown) => unknown) => f({ set: (p: string, d: Record<string, unknown>) => cloud.docs.set(p, d), delete: (p: string) => cloud.docs.delete(p) }),
    }
})
vi.mock('../payProfile', () => ({ payProfile: { accounts: [] } }))
vi.mock('../cloudSync', () => ({ getCloudUser: () => cloud.user }))

import { captureTripLink, checkTrip, clearTripLink, createTripLink, deleteMyTripLinks, fetchTripLink, loadTripLinks, pendingTrip, shareContent, stopTripLink, tripLinkOf, tripLinks, tripLinkUrl } from '../tripLinks'
import { getTripStorageKey } from '../../stores/tripList'

const want = { stays: false, guides: true, lists: false }
const save = (title: string) => localStorage.setItem(getTripStorageKey('t1'), JSON.stringify({ title: '九州', startDate: '2027-01-04', travelerNames: { a: '小美' }, days: [{ dateStr: '', events: [{ title, location: '福岡市某處一段', category: 'fun', time: '09:00', cost: 0 }] }], backups: [] }))

describe('用連結把行程給朋友', () => {
    beforeEach(() => {
        localStorage.clear()
        setActivePinia(createPinia())
        cloud.docs.clear()
        cloud.user = { uid: 'zhe', name: '阿哲' }
        Object.assign(tripLinks, { uid: '', list: [] })
        save('櫛田神社')
    })
    it('朋友讀得到內容；24 小時後、收回後就讀不到', async () => {
        const l = await createTripLink('t1', shareContent('t1', want)!)
        expect((await fetchTripLink(l.code))?.content?.days[0].events[0].title).toBe('櫛田神社')
        expect(tripLinkOf('t1')?.code).toBe(l.code)
        vi.useFakeTimers({ now: Date.now() + 86401000 })
        expect(await fetchTripLink(l.code)).toBeNull()
        expect(tripLinkOf('t1')).toBeUndefined()
        await loadTripLinks()
        expect(cloud.docs.size).toBe(0)
        vi.useRealTimers()
        const l2 = await createTripLink('t1', shareContent('t1', want)!)
        await stopTripLink(l2)
        expect(await fetchTripLink(l2.code)).toBeNull()
    })
    it('一趟只有一個連結，重做舊的就失效；刪帳號全部清掉', async () => {
        const a = await createTripLink('t1', shareContent('t1', want)!), b = await createTripLink('t1', shareContent('t1', want)!)
        expect(await fetchTripLink(a.code)).toBeNull()
        expect(await fetchTripLink(b.code)).not.toBeNull()
        await deleteMyTripLinks('zhe')
        expect(cloud.docs.size).toBe(0)
    })
    it('站名寫到旅伴、電話會提醒；地點本來就要給，不提醒', () => {
        expect(checkTrip('t1', shareContent('t1', want)!)).toEqual([])
        save('接小美 0912-345-678')
        expect(checkTrip('t1', shareContent('t1', want)!).map(h => h.kind)).toEqual(['旅伴名字', '電話'])
    })
    it('內容壞掉或網址不完整就是不能用', async () => {
        const l = await createTripLink('t1', shareContent('t1', want)!)
        cloud.docs.get(`tripLinks/${l.code}`)!.body = '{壞掉'
        expect(await fetchTripLink(l.code)).toBeNull()
        history.replaceState(null, '', '/?copy=abc&openExternalBrowser=1')
        captureTripLink()
        expect(pendingTrip.code).toBe('x')
        expect(location.search).toBe('?openExternalBrowser=1')
        clearTripLink()
        expect(pendingTrip.code).toBe('')
        expect(tripLinkUrl(l.code)).toContain(`/?copy=${l.code}&`)
    })
})
