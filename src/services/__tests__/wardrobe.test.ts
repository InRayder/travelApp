import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

const fs = vi.hoisted(() => ({ next: null as null | ((s: unknown) => void), set: vi.fn(async (_ref: unknown, _data: unknown) => {}) }))
vi.mock('../firebase', () => ({ isCloudConfigured: true, firebaseConfig: {}, getFirebase: async () => ({ db: {}, app: {}, auth: {} }) }))
vi.mock('firebase/firestore', () => ({
    doc: (_db: unknown, ...p: string[]) => p.join('/'), collection: (_db: unknown, ...p: string[]) => p.join('/'),
    onSnapshot: (_r: unknown, cb: (s: unknown) => void) => { fs.next = cb; return () => {} }, setDoc: fs.set, deleteDoc: vi.fn(),
}))

import { startCollection } from '../collection'
import { owned, wearing } from '../wardrobe'
import { useAuthStore } from '../../stores/auth'

const flush = async () => { for (let i = 0; i < 8; i++) await nextTick(); await new Promise(r => setTimeout(r)) }
const snap = (w: unknown, meta = {}) => ({ docs: [{ id: '_wardrobe', data: () => w }], metadata: { fromCache: false, hasPendingWrites: false, ...meta } })
const doc = (o: object, updatedAt: string) => ({ v: 1, on: {}, bg: 'sea', saved: [], ...o, updatedAt })
const sent = () => fs.set.mock.calls.filter(c => c[0] === `users/${uid}/collection/_wardrobe`).map(c => c[1] as { buy?: object; on: object; updatedAt: string })

// 換一個帳號，上一個測試的雲端資料才不會帶過來
let n = 0, uid = ''
beforeEach(async () => {
    uid = `u${++n}`
    localStorage.clear()
    setActivePinia(createPinia())
    fs.set.mockReset().mockResolvedValue(undefined)
    localStorage.setItem(`easy_trip_wardrobe_v1:${uid}`, JSON.stringify(doc({ buy: { 'hat:cap': 15 } }, '2026-12-01T00:00:00Z')))
    useAuthStore().user = { uid } as never
    startCollection()
    await flush()
})

describe('衣櫃的同步', () => {
    it('別台裝置比較新：穿搭用它的，這台換到的衣服也留著並補送，之後不再重送', async () => {
        const theirs = doc({ on: { feet: 'socks' }, buy: { 'feet:socks': 10 } }, '2026-12-02T00:00:00Z')
        // 先收到快取的，再收到伺服器的
        fs.next!(snap(theirs, { fromCache: true }))
        fs.next!(snap(theirs))
        await flush()
        expect(wearing.value.on).toEqual({ feet: 'socks' })
        expect(['hat:cap', 'feet:socks'].every(k => owned.value.has(k))).toBe(true)
        expect(sent()).toHaveLength(1)
        expect(sent()[0].buy).toEqual({ 'hat:cap': 15, 'feet:socks': 10 })
        fs.next!(snap(sent()[0]))
        await flush()
        expect(sent()).toHaveLength(1)
    })
    it('兩邊一樣就不送；寫入被拒絕時不會一直重試', async () => {
        fs.next!(snap(doc({ buy: { 'hat:cap': 15 } }, '2026-12-01T00:00:00Z')))
        await flush()
        expect(sent()).toHaveLength(0)
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        fs.set.mockRejectedValue(new Error('permission-denied'))
        const old = snap(doc({}, '2026-12-01T00:00:00Z'))
        for (let i = 0; i < 3; i++) { fs.next!(old); await flush() }
        expect(sent()).toHaveLength(1)
        expect(owned.value.has('hat:cap')).toBe(true)
    })
})
