/**
 * 雲端同步流程測試：用記憶體版的假 Firestore 取代真的 SDK，
 * 驗證上傳、本機修改送出、收到別台裝置變更、離線時改的內容不會被蓋掉。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// ---------------- 假 Firestore ----------------
type Listener = { path: string; kind: 'doc' | 'col'; cb: (s: any) => void; seen: Map<string, string> }
const db = new Map<string, any>()
let listeners: Listener[] = []
let autoId = 0
const clone = (v: any) => JSON.parse(JSON.stringify(v))
const childrenOf = (col: string) => [...db.keys()].filter(k => k.startsWith(col + '/') && !k.slice(col.length + 1).includes('/'))

function fire(l: Listener) {
    if ((l as any).where) {
        const w = (l as any).where
        const keys = childrenOf(l.path).filter(k => (db.get(k)[w.field] || []).includes(w.value))
        l.cb({ docs: keys.map(k => ({ id: k.split('/').pop(), data: () => clone(db.get(k)) })), metadata: { fromCache: false } })
        return
    }
    if (l.kind === 'doc') {
        const data = db.get(l.path)
        l.cb({ exists: () => data !== undefined, data: () => clone(data), metadata: { hasPendingWrites: false, fromCache: false } })
        return
    }
    const now = new Map(childrenOf(l.path).map(k => [k, JSON.stringify(db.get(k))]))
    const changes: any[] = []
    now.forEach((v, k) => {
        if (l.seen.get(k) !== v) changes.push({ type: l.seen.has(k) ? 'modified' : 'added', doc: { id: k.split('/').pop(), data: () => JSON.parse(v) } })
    })
    l.seen.forEach((v, k) => {
        if (!now.has(k)) changes.push({ type: 'removed', doc: { id: k.split('/').pop(), data: () => JSON.parse(v) } })
    })
    l.seen = now
    if (changes.length || !(l as any).fired) {
        ;(l as any).fired = true
        l.cb({ docChanges: () => changes })
    }
}
const notifyAll = () => listeners.forEach(fire)
const remoteWrite = (path: string, data: any) => { if (data === null) db.delete(path); else db.set(path, clone(data)); notifyAll() }

vi.mock('firebase/firestore', () => ({
    doc: (base: any, ...segs: string[]) => {
        if (base?.kind === 'col') { const id = 'auto' + (++autoId); return { kind: 'doc', path: base.path + '/' + id, id } }
        const path = segs.join('/')
        return { kind: 'doc', path, id: segs[segs.length - 1] }
    },
    collection: (_db: any, ...segs: string[]) => ({ kind: 'col', path: segs.join('/') }),
    onSnapshot: (ref: any, ...args: any[]) => {
        const cb = typeof args[0] === 'function' ? args[0] : args[1]
        const l: Listener = { path: ref.path, kind: ref.kind, cb, seen: new Map() }
        ;(l as any).where = ref.where
        listeners.push(l)
        queueMicrotask(() => fire(l))
        return () => { listeners = listeners.filter(x => x !== l) }
    },
    writeBatch: () => {
        const ops: Array<[string, any]> = []
        return {
            set: (ref: any, data: any) => ops.push([ref.path, clone(data)]),
            delete: (ref: any) => ops.push([ref.path, null]),
            commit: async () => { ops.forEach(([p, d]) => d === null ? db.delete(p) : db.set(p, d)); notifyAll() }
        }
    },
    query: (col: any, w: any) => ({ ...col, where: w }),
    where: (field: string, op: string, value: any) => ({ field, op, value }),
    getDocs: async (q: any) => {
        let keys = childrenOf(q.path)
        if (q.where) keys = keys.filter(k => (db.get(k)[q.where.field] || []).includes(q.where.value))
        return { docs: keys.map(k => ({ id: k.split('/').pop(), data: () => clone(db.get(k)) })) }
    }
}))
vi.mock('../firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ db: {}, auth: {}, app: {} })
}))

import { useTripStore } from '../../stores/trip'
import { useTripListStore, LEGACY_TRIP_ID } from '../../stores/tripList'
import { setCloudUser, uploadLocalTrip, syncActiveTrip, stopTripSync, refreshCloudTrips, watchCloudTrips, syncState, deleteTrip, localOnlyTrips, unsyncTrip, deleteAllOwnedCloudTrips } from '../cloudSync'
import { useAuthStore } from '../../stores/auth'

const flush = async (ms = 0) => {
    for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0))
    if (ms) await new Promise(r => setTimeout(r, ms))
    for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0))
}

const user = { uid: 'u1', name: '我', photoURL: '', provider: 'google.com' }

beforeEach(() => {
    stopTripSync()
    db.clear()
    listeners = []
    localStorage.clear()
    setActivePinia(createPinia())
})

async function setupUploaded() {
    const list = useTripListStore()
    list.loadIndex()
    const store = useTripStore()
    store.loadData(list.activeTripId)
    store.addExpenseRecord({ id: 'x0', title: '機票', amount: 8000, currency: 'TWD', category: 'transport', date: '2026-09-10', payer: '我', split: ['我'] })
    setCloudUser(user)
    const id = await uploadLocalTrip(LEGACY_TRIP_ID)
    await flush()
    return { list, store, id }
}

describe('cloudSync', () => {
    it('上傳本機行程：建立主文件與子文件，清單換成雲端 id 並留下備份', async () => {
        const { list, store, id } = await setupUploaded()
        const main = db.get(`trips/${id}`)
        expect(main.ownerId).toBe('u1')
        expect(main.memberIds).toEqual(['u1'])
        expect(main.settings.aiSettings).toBeUndefined()
        expect(childrenOf(`trips/${id}/days`).length).toBe(store.days.length)
        expect(childrenOf(`trips/${id}/expenses`).length).toBe(store.expenses.length)
        expect(db.get(childrenOf(`trips/${id}/expenses`)[0]).createdBy).toBe('u1')
        expect(list.activeTripId).toBe(id)
        expect(list.trips[0].cloud).toBe(true)
        expect(store.id).toBe(id)
        expect(localStorage.getItem('easy_trip_backup_v1:' + LEGACY_TRIP_ID)).toBeTruthy()
    })

    it('本機修改只寫有變的文件；別台裝置的修改會套用進來', async () => {
        const { store, id } = await setupUploaded()
        const before = JSON.stringify(db.get(`trips/${id}/days/d001`))
        store.title = '改過的標題'
        store.saveData()
        store.addExpenseRecord({ id: 'new1', title: '咖啡', amount: 500, currency: 'JPY', category: 'food', date: '2026-09-10', payer: '我', split: ['我'] })
        await flush(1000)
        expect(db.get(`trips/${id}`).title).toBe('改過的標題')
        expect(db.get(`trips/${id}/expenses/new1`).createdBy).toBe('u1')
        expect(JSON.stringify(db.get(`trips/${id}/days/d001`))).toBe(before)

        // 別台裝置改了記帳金額
        remoteWrite(`trips/${id}/expenses/new1`, { ...db.get(`trips/${id}/expenses/new1`), amount: 999 })
        await flush(100)
        expect(store.expenses.find(e => e.id === 'new1')?.amount).toBe(999)
        expect(syncState.status).not.toBe('error')
    })

    it('本機還沒送出的修改不會被雲端蓋掉', async () => {
        const { store, id } = await setupUploaded()
        store.title = '本機標題'
        store.saveData() // 還在等待送出（800ms）
        const exp = db.get(childrenOf(`trips/${id}/expenses`)[0])
        remoteWrite(childrenOf(`trips/${id}/expenses`)[0], { ...exp, title: '雲端改的' })
        await flush(50)
        expect(store.title).toBe('本機標題')
        expect(store.expenses.find(e => e.id === exp.id)?.title).toBe('雲端改的')
        await flush(1000)
        expect(db.get(`trips/${id}`).title).toBe('本機標題')
        expect(db.get(`trips/${id}`).memberIds).toEqual(['u1'])
    })

    it('新裝置登入：從雲端下載行程，以雲端內容為準', async () => {
        const { id, store } = await setupUploaded()
        const title = store.title
        stopTripSync()
        // 模擬另一台裝置：清空本機
        localStorage.clear()
        setActivePinia(createPinia())
        const list = useTripListStore()
        list.loadIndex()
        setCloudUser(user)
        await refreshCloudTrips()
        list.setActiveTrip(id)
        const store2 = useTripStore()
        store2.loadData(id)
        expect(store2.days).toEqual([])
        await syncActiveTrip()
        await flush(100)
        expect(store2.title).toBe(title)
        expect(store2.days.length).toBeGreaterThan(0)
        // 下載後不應該把雲端內容改掉
        expect(db.get(`trips/${id}`).title).toBe(title)
    })

    it('監聽雲端行程清單：別台裝置新增的行程會即時出現在清單', async () => {
        const { id } = await setupUploaded()
        const list = useTripListStore()
        await watchCloudTrips()
        remoteWrite('trips/other', { title: '另一台建立的', ownerId: 'u1', memberIds: ['u1'], members: { u1: { role: 'owner' } }, updatedAt: '2030-01-01T00:00:00Z' })
        await flush()
        expect(list.trips.map(t => t.id)).toEqual(expect.arrayContaining([id, 'other']))
        remoteWrite('trips/other', null)
        await flush()
        expect(list.trips.some(t => t.id === 'other')).toBe(false)
    })

    it('B 裝置登入：自動打開雲端上最近更新的行程並下載內容', async () => {
        const { id, store } = await setupUploaded()
        const title = store.title
        stopTripSync()
        setCloudUser(null)
        // 另一台裝置：有自己的本機範例行程，從沒登入過
        localStorage.clear()
        setActivePinia(createPinia())
        const listB = useTripListStore()
        listB.loadIndex()
        const storeB = useTripStore()
        storeB.loadData(listB.activeTripId)
        const auth = useAuthStore()
        await auth.handleUser(user)
        await flush(100)
        expect(listB.activeTripId).toBe(id)
        expect(storeB.id).toBe(id)
        expect(storeB.title).toBe(title)
        expect(storeB.days.length).toBeGreaterThan(0)
        // B 只有沒改過的範例行程：不跳出上傳視窗，避免雲端多一份範例
        expect(auth.isMigrationOpen).toBe(false)
        expect(auth.hasCloudTrips).toBe(true)
    })

    it('刪除雲端行程：主文件與所有子文件都刪掉，清單移除並切到其他行程', async () => {
        const { id, list, store } = await setupUploaded()
        expect(childrenOf(`trips/${id}/days`).length).toBeGreaterThan(0)
        await deleteTrip(id)
        expect([...db.keys()].filter(k => k.startsWith(`trips/${id}`))).toEqual([])
        expect(list.trips.some(t => t.id === id)).toBe(false)
        expect(list.trips.length).toBe(1)
        expect(store.id).toBe(list.activeTripId)
    })

    it('取消同步：行程改回只在這台裝置，內容保留，雲端資料刪除', async () => {
        const { id, list, store } = await setupUploaded()
        await watchCloudTrips()
        const localId = await unsyncTrip(id)
        await flush()
        expect([...db.keys()].filter(k => k.startsWith(`trips/${id}`))).toEqual([])
        expect(list.trips.some(t => t.id === id)).toBe(false)
        const meta = list.trips.find(t => t.id === localId)!
        expect(meta.cloud).toBe(false)
        expect(list.activeTripId).toBe(localId)
        expect(store.id).toBe(localId)
        expect(store.expenses.some(e => e.id === 'x0')).toBe(true)
        // 重新讀取本機資料也還在
        store.loadData(localId)
        expect(store.expenses.some(e => e.id === 'x0')).toBe(true)
        // 改回本機後可以再上傳
        expect(localOnlyTrips().map(t => t.id)).toContain(localId)
    })

    it('刪除帳號前：只刪自己擁有的雲端行程（含子文件），別人的行程不動', async () => {
        const { id } = await setupUploaded()
        remoteWrite('trips/other', { title: '朋友的行程', ownerId: 'u2', memberIds: ['u2', 'u1'] })
        remoteWrite('trips/other/days/d000', { date: '2026-09-10' })
        const count = await deleteAllOwnedCloudTrips()
        expect(count).toBe(1)
        expect([...db.keys()].filter(k => k.startsWith(`trips/${id}`))).toEqual([])
        expect(db.has('trips/other')).toBe(true)
        expect(db.has('trips/other/days/d000')).toBe(true)
    })

    it('沒改過的範例行程不列入要上傳的本機行程', async () => {
        const list = useTripListStore()
        list.loadIndex()
        const store = useTripStore()
        store.loadData(list.activeTripId)
        expect(localOnlyTrips()).toEqual([])
        store.title = '我改過了'
        store.saveData()
        expect(localOnlyTrips().map(t => t.id)).toEqual([list.activeTripId])
    })

    it('登入中新增行程：即時監聽先收到新行程時，清單也不會出現兩筆', async () => {
        await setupUploaded()
        const list = useTripListStore()
        const store = useTripStore()
        await watchCloudTrips()
        const localId = list.createTrip('台北')
        store.initBlankTrip(localId, '台北')
        // 上傳途中的每一刻，清單上都不能同時有本機與雲端兩筆「台北」
        let maxSeen = 0
        const stop = list.$subscribe(() => { maxSeen = Math.max(maxSeen, list.trips.filter(t => t.title === '台北').length) }, { flush: 'sync' })
        const newId = await uploadLocalTrip(localId)
        await flush()
        stop()
        expect(maxSeen).toBe(1)
        expect(list.trips.filter(t => t.id === newId).length).toBe(1)
        expect(list.trips.filter(t => t.title === '台北').length).toBe(1)
        expect([...db.keys()].filter(k => /^trips\/[^/]+$/.test(k) && db.get(k).title === '台北').length).toBe(1)
    })
})
