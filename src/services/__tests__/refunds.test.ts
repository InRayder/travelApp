import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

type Snap = { data: () => unknown; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
const fs = vi.hoisted(() => ({ next: null as null | ((s: unknown) => void), set: vi.fn(async (_ref: unknown, _data: unknown) => {}), del: vi.fn(async () => {}) }))
vi.mock('../firebase', () => ({ isCloudConfigured: true, firebaseConfig: {}, getFirebase: async () => ({ db: {}, app: {}, auth: {} }) }))
vi.mock('firebase/firestore', () => ({
    doc: (_db: unknown, ...p: string[]) => p.join('/'), collection: (_db: unknown, ...p: string[]) => p.join('/'),
    onSnapshot: (_r: unknown, cb: (s: unknown) => void) => { fs.next = cb; return () => {} }, setDoc: fs.set, deleteDoc: fs.del,
}))

import { deleteRefunds, moveRefunds, refunds, setMarks, startRefunds } from '../refunds'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'

const flush = async () => { for (let i = 0; i < 8; i++) await nextTick(); await new Promise(r => setTimeout(r)) }
const snap = (marks: object | null): Snap => ({ data: () => (marks ? { marks } : undefined), metadata: { fromCache: false, hasPendingWrites: false } })
const KEY = 'easy_trip_refunds_v1:'

function open(cloud: boolean) {
    const list = useTripListStore()
    list.trips = [{ id: 't1', title: '九州', cloud, updatedAt: '' }] as never
    list.activeTripId = 't1'
    useAuthStore().user = (cloud ? { uid: 'u1' } : null) as never
    startRefunds()
}
beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    fs.set.mockReset().mockResolvedValue(undefined)
    fs.del.mockClear()
    fs.next = null
})

describe('退稅進度的存取', () => {
    it('本機行程只存在這台裝置；復原會拿掉欄位', async () => {
        open(false)
        expect(setMarks(['e1', 'e2'], { ok: '2027-01-08' })).toBe(true)
        setMarks(['e1'], { ok: undefined })
        const saved = JSON.parse(localStorage.getItem(`${KEY}me:t1`)!)
        expect(saved.e2.ok).toBe('2027-01-08')
        expect(saved.e1).not.toHaveProperty('ok')
        await flush()
        expect(fs.set).not.toHaveBeenCalled()
    })
    it('雲端行程同步到自己帳號，合併雲端比較新的', async () => {
        open(true)
        await flush()
        setMarks(['e1'], { ok: '2027-01-08' })
        await flush()
        expect(fs.set.mock.calls[0][0]).toBe('users/u1/refunds/t1')
        fs.next!(snap({ e1: { got: 900, at: '2099' } }))
        expect(refunds.marks.e1.got).toBe(900)
    })
    it('規則還沒更新、寫不上去時，留在這台裝置', async () => {
        fs.set.mockRejectedValue(new Error('denied'))
        open(true)
        await flush()
        setMarks(['e1'], { ok: '2027-01-08' })
        await flush()
        expect(localStorage.getItem(`${KEY}u1:t1`)).toContain('2027-01-08')
    })
    it('換行程代號時跟著走，刪除行程時一起刪', async () => {
        open(false)
        setMarks(['e1'], { ok: '2027-01-08' })
        moveRefunds('t1', 'c1', '', 'u1')
        expect(localStorage.getItem(`${KEY}me:t1`)).toBeNull()
        expect(localStorage.getItem(`${KEY}u1:c1`)).toContain('2027-01-08')
        await deleteRefunds('c1', 'u1')
        expect(localStorage.getItem(`${KEY}u1:c1`)).toBeNull()
        expect(fs.del).toHaveBeenCalledOnce()
    })
})
