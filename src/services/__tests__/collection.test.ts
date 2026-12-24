import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

const fs = vi.hoisted(() => ({ next: null as null | ((s: unknown) => void), set: vi.fn(async (_ref: unknown, _data: unknown) => {}), del: vi.fn(async () => {}) }))
vi.mock('../firebase', () => ({ isCloudConfigured: true, firebaseConfig: {}, getFirebase: async () => ({ db: {}, app: {}, auth: {} }) }))
vi.mock('firebase/firestore', () => ({
    doc: (_db: unknown, ...p: string[]) => p.join('/'), collection: (_db: unknown, ...p: string[]) => p.join('/'),
    onSnapshot: (_r: unknown, cb: (s: unknown) => void) => { fs.next = cb; return () => {} }, setDoc: fs.set, deleteDoc: fs.del,
}))

import { allFacts, collection, exampleFacts, EXAMPLE_TODAY, markStickersSeen, moveFacts, newStickers, saveFacts, startCollection } from '../collection'
import { useAuthStore } from '../../stores/auth'
import { buildCollection, type TripFacts } from '../../utils/collection'

const facts = (o: Partial<TripFacts> = {}): TripFacts => ({ v: 1, title: '九州', start: '2026-01-04', end: '2026-01-08', places: [{ n: '太宰府天滿宮', d: '2026-01-08', k: 'shrine' }], moves: [], hits: { first: '2026-01-04' }, updatedAt: '2026-01-09T00:00:00Z', ...o })
const flush = async () => { for (let i = 0; i < 8; i++) await nextTick(); await new Promise(r => setTimeout(r)) }
const snap = (docs: Record<string, TripFacts>) => ({ docs: Object.entries(docs).map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false, hasPendingWrites: false } })
const login = (uid: string) => { useAuthStore().user = (uid ? { uid } : null) as never }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    fs.set.mockReset().mockResolvedValue(undefined)
    fs.next = null
})

describe('圖鑑的存取', () => {
    it('本機行程存在這台裝置，不碰雲端', () => {
        startCollection()
        saveFacts('t1', facts(), false)
        expect(collection.value.kinds.find(k => k.id === 'shrine')!.sticker!.name).toBe('太宰府天滿宮')
        expect(localStorage.getItem('easy_trip_collection_v1:me')).toContain('太宰府天滿宮')
        expect(fs.set).not.toHaveBeenCalled()
    })
    it('雲端行程存到自己帳號底下；內容沒變不重寫', async () => {
        login('u1')
        startCollection()
        await flush()
        saveFacts('c1', facts(), true)
        saveFacts('c1', facts({ updatedAt: '2026-02-01T00:00:00Z' }), true)
        await flush()
        expect(fs.set).toHaveBeenCalledTimes(1)
        expect(fs.set.mock.calls[0][0]).toBe('users/u1/collection/c1')
    })
    it('雲端寫不進去時留在這台裝置，而且不會一直重試', async () => {
        fs.set.mockRejectedValue(new Error('permission-denied'))
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        login('u1')
        startCollection()
        await flush()
        saveFacts('c1', facts(), true)
        await flush()
        fs.next!(snap({}))
        fs.next!(snap({}))
        await flush()
        expect(fs.set).toHaveBeenCalledTimes(1)
        expect(allFacts.value.c1).toBeTruthy()
        expect(localStorage.getItem('easy_trip_collection_v1:u1')).toContain('太宰府天滿宮')
    })
    it('別台裝置算不到的「手札完成」不會被蓋掉', async () => {
        startCollection()
        saveFacts('t1', facts({ hits: { first: '2026-01-04', book: '2026-01-08' } }), false)
        saveFacts('t1', facts({ title: '改名' }), false)
        expect(allFacts.value.t1).toMatchObject({ title: '改名', hits: { book: '2026-01-08' } })
    })
    it('行程上傳後跟著換 id', async () => {
        login('u1')
        startCollection()
        await flush()
        saveFacts('t1', facts(), false)
        moveFacts('t1', 'c1', '', 'u1')
        expect(Object.keys(allFacts.value)).toEqual(['c1'])
        expect(localStorage.getItem('easy_trip_collection_v1:me')).toBe('{}')
    })
    it('看過的貼紙不再標新', () => {
        login('')
        startCollection()
        saveFacts('t1', facts(), false)
        expect(newStickers.value.has('kind:shrine')).toBe(true)
        markStickersSeen(['kind:shrine'])
        expect(newStickers.value.has('kind:shrine')).toBe(false)
    })
    it('範例圖鑑有東西可以看，而且不會存起來', async () => {
        startCollection()
        const c = buildCollection(await exampleFacts(), { today: EXAMPLE_TODAY })
        expect(c.kinds.filter(k => k.sticker).length).toBeGreaterThan(4)
        expect(c.cities.length).toBeGreaterThan(3)
        expect(c.achievements.filter(a => a.sticker).map(a => a.id)).toEqual(expect.arrayContaining(['first', 'fly', 'ferry', 'together']))
        expect(localStorage.getItem('easy_trip_collection_v1:me')).toBeNull()
    })
})
