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

import { actual, deleteActual, moveActual, setStop, startActual } from '../actual'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'

const stop = { s: 'visited' as const, a: '13:06', by: 'checkin' as const, d: '2027-01-07', p: '13:00', t: '唐戶市場' }
const snap = (stops: object | null): Snap => ({ data: () => (stops ? { stops } : undefined), metadata: { fromCache: false, hasPendingWrites: false } })
const flush = async () => { for (let i = 0; i < 8; i++) await nextTick(); await new Promise(r => setTimeout(r)) }

function open(cloud: boolean) {
    const list = useTripListStore()
    list.trips = [{ id: 't1', title: '九州', cloud, updatedAt: '' }] as never
    list.activeTripId = 't1'
    useAuthStore().user = (cloud ? { uid: 'u1' } : null) as never
    startActual()
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    fs.set.mockReset().mockResolvedValue(undefined)
    fs.del.mockClear()
    fs.next = null
})

describe('實際旅程的存取', () => {
    it('本機行程存在這台裝置，不碰雲端；取消後留一筆 none', async () => {
        open(false)
        expect(setStop('e1', stop)).toBe(true)
        expect(JSON.parse(localStorage.getItem('easy_trip_actual_v1:me:t1')!).e1.a).toBe('13:06')
        setStop('e1', null)
        expect(actual.stops.e1.s).toBe('none')
        await flush()
        expect(fs.set).not.toHaveBeenCalled()
    })

    it('雲端行程存到自己帳號底下，先讀到的雲端紀錄會合併', async () => {
        open(true)
        await flush()
        fs.next!(snap({ e0: { ...stop, at: '2027-01-07T01:00:00.000Z' } }))
        setStop('e1', stop)
        await flush()
        const [path, data] = fs.set.mock.calls[0] as [string, { stops: object }]
        expect(path).toBe('users/u1/actual/t1')
        expect(Object.keys(data.stops)).toEqual(['e0', 'e1'])
    })

    it('規則還沒更新、雲端拒絕時，留在這台裝置，而且不會一直重送', async () => {
        fs.set.mockRejectedValue(new Error('permission-denied'))
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        open(true)
        await flush()
        setStop('e1', stop)
        await flush()
        fs.next!(snap(null))
        fs.next!(snap(null))
        await flush()
        expect(fs.set).toHaveBeenCalledTimes(1)
        expect(actual.localOnly).toBe(true)
        expect(actual.stops.e1.a).toBe('13:06')
    })

    it('離線時按的，連上後補送', async () => {
        localStorage.setItem('easy_trip_actual_v1:u1:t1', JSON.stringify({ e1: { ...stop, at: '2027-01-07T05:00:00.000Z' } }))
        open(true)
        await flush()
        fs.next!(snap(null))
        await flush()
        expect(fs.set).toHaveBeenCalledTimes(1)
    })

    it('上傳後紀錄跟著新的行程走；刪除行程時一起刪', async () => {
        open(false)
        setStop('e1', stop)
        moveActual('t1', 'c1', '', 'u1')
        expect(localStorage.getItem('easy_trip_actual_v1:me:t1')).toBeNull()
        expect(localStorage.getItem('easy_trip_actual_v1:u1:c1')).toContain('13:06')
        await deleteActual('c1', 'u1')
        expect(localStorage.getItem('easy_trip_actual_v1:u1:c1')).toBeNull()
        expect(fs.del).toHaveBeenCalledWith('users/u1/actual/c1')
    })
})
