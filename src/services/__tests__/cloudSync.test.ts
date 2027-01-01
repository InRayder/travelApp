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
/** 批次寫入永遠等不到回覆（離線） */
let commitHangs = false
/** 讓下一次批次寫入失敗 */
let commitFails: (() => Error) | null = null
const clone = (v: any) => JSON.parse(JSON.stringify(v))
const childrenOf = (col: string) => [...db.keys()].filter(k => k.startsWith(col + '/') && !k.slice(col.length + 1).includes('/'))

function fire(l: Listener) {
    if ((l as any).where) {
        const w = (l as any).where
        const keys = childrenOf(l.path).filter(k => matches(db.get(k), w))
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
        l.cb({ docChanges: () => changes, size: now.size, metadata: { hasPendingWrites: false, fromCache: false } })
    }
}
const matches = (data: any, w: any) => w.op === 'array-contains' ? (data[w.field] || []).includes(w.value) : data[w.field] === w.value
/** 模擬 updateDoc：支援 a.b.c 欄位路徑、arrayUnion／arrayRemove／deleteField */
function applyUpdate(base: any, data: any) {
    const out = clone(base || {})
    for (const [path, val] of Object.entries<any>(data)) {
        const keys = path.split('.')
        let o = out
        keys.slice(0, -1).forEach(k => { o[k] = o[k] || {}; o = o[k] })
        const last = keys[keys.length - 1]
        if (val?.__op === 'delete') delete o[last]
        else if (val?.__op === 'union') o[last] = [...new Set([...(o[last] || []), ...val.v])]
        else if (val?.__op === 'remove') o[last] = (o[last] || []).filter((x: any) => !val.v.includes(x))
        else o[last] = clone(val)
    }
    return out
}
const mountCard = () => mount(ExpenseClashCard)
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
            update: (ref: any, data: any) => ops.push([ref.path, applyUpdate(db.get(ref.path), data)]),
            delete: (ref: any) => ops.push([ref.path, null]),
            commit: async () => { if (commitHangs) await new Promise(() => {}); const err = commitFails?.(); if (err) throw err; ops.forEach(([p, d]) => d === null ? db.delete(p) : db.set(p, d)); notifyAll() }
        }
    },
    runTransaction: async (_db: any, fn: any) => {
        const err = commitFails?.()
        if (err) throw err
        const ops: Array<[string, any]> = []
        const out = await fn({
            get: async (ref: any) => { const d = db.get(ref.path); return { exists: () => d !== undefined, data: () => clone(d) } },
            set: (ref: any, data: any) => ops.push([ref.path, clone(data)]),
            update: (ref: any, data: any) => ops.push([ref.path, applyUpdate(db.get(ref.path), data)]),
            delete: (ref: any) => ops.push([ref.path, null])
        })
        ops.forEach(([p, d]) => d === null ? db.delete(p) : db.set(p, d))
        notifyAll()
        return out
    },
    query: (col: any, ...ws: any[]) => ({ ...col, where: ws[0], wheres: ws }),
    where: (field: string, op: string, value: any) => ({ field, op, value }),
    getDocs: async (q: any) => {
        let keys = childrenOf(q.path)
        for (const w of q.wheres || []) keys = keys.filter(k => matches(db.get(k), w))
        return { docs: keys.map(k => ({ id: k.split('/').pop(), ref: { kind: 'doc', path: k }, data: () => clone(db.get(k)) })) }
    },
    getDoc: async (ref: any) => {
        const data = db.get(ref.path)
        // 跟 firestore.rules 一樣：不是成員讀不到行程主文件
        const uid = (await import('../cloudSync')).getCloudUser()?.uid
        if (/^trips\/[^/]+$/.test(ref.path) && data && uid && !(data.memberIds || []).includes(uid)) {
            throw Object.assign(new Error('Missing or insufficient permissions'), { code: 'permission-denied' })
        }
        return { id: ref.id, exists: () => data !== undefined, data: () => clone(data) }
    },
    setDoc: async (ref: any, data: any) => { db.set(ref.path, clone(data)); notifyAll() },
    updateDoc: async (ref: any, data: any) => {
        if (!db.has(ref.path)) throw Object.assign(new Error('not found'), { code: 'not-found' })
        db.set(ref.path, applyUpdate(db.get(ref.path), data)); notifyAll()
    },
    deleteDoc: async (ref: any) => { db.delete(ref.path); notifyAll() },
    arrayUnion: (...v: any[]) => ({ __op: 'union', v }),
    arrayRemove: (...v: any[]) => ({ __op: 'remove', v }),
    deleteField: () => ({ __op: 'delete' }),
    Timestamp: { fromMillis: (ms: number) => ({ seconds: Math.floor(ms / 1000), nanoseconds: 0 }) }
}))
const trash = { photos: vi.fn(async () => [] as string[]), leave: vi.fn(async (_erase: boolean) => {}) }
vi.mock('../aiProxy', async orig => ({ ...await orig<typeof import('../aiProxy')>(), trashedPhotos: () => trash.photos(), leaveTrashed: (erase: boolean) => trash.leave(erase) }))
vi.mock('../firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ db: {}, auth: {}, app: {} })
}))

import { useTripStore } from '../../stores/trip'
import { getTripStorageKey, useTripListStore, LEGACY_TRIP_ID } from '../../stores/tripList'
import { setCloudUser, uploadLocalTrip, syncActiveTrip, stopTripSync, refreshCloudTrips, watchCloudTrips, syncState, deleteTrip, localOnlyTrips, unsyncTrip, deleteAllOwnedCloudTrips } from '../cloudSync'
import { purgeTrip, restoreTrip, sweepTrash, trashTrip } from '../trash'
import { mount } from '@vue/test-utils'
import { expenseClashes } from '../expenseClash'
import ExpenseClashCard from '../../components/tablet/ExpenseClashCard.vue'
import { useNotificationStore } from '../../stores/notification'
import { useAuthStore } from '../../stores/auth'
import { setTripArchived } from '../archive'
import { lockSettlement, setTransferPaid, unlockSettlement } from '../settlement'
import { createInvite, joinTrip, revokeInvite, updateMemberPerms, removeMember, leaveTrip, leaveAllSharedTrips, listInvites } from '../members'
import { syncState as membersSyncState } from '../cloudSync'

const flush = async (ms = 0) => {
    for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0))
    if (ms) await new Promise(r => setTimeout(r, ms))
    for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0))
}

const user = { uid: 'u1', name: '我', photoURL: '', provider: 'google.com' }

/** 換一組新的 store。提醒 5 秒後會自己關，關的時候 pinia 會切回舊的 store，正在等上傳的測試就傳不出去：測試裡的提醒不自動關 */
function freshPinia() {
    setActivePinia(createPinia())
    const notify = useNotificationStore(), add = notify.add
    notify.add = (message, type) => add(message, type, 0)
}

beforeEach(() => {
    stopTripSync()
    db.clear()
    commitFails = null
    commitHangs = false
    listeners = []
    localStorage.clear()
    freshPinia()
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

beforeEach(() => { expenseClashes.tripId = ''; expenseClashes.list = [] })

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

    it('記一筆再刪掉：雲端也刪掉，不會跑回來', async () => {
        const { store, id } = await setupUploaded()
        store.addExpenseRecord({ id: 's1', title: 'A 轉帳給 B', amount: 500, currency: 'JPY', category: 'settlement', kind: 'settlement', date: '2026-09-10', payer: '我', split: ['我'], splitMethod: 'custom', customShares: { 我: 500 } } as any)
        await flush(1000)
        expect(db.get(`trips/${id}/expenses/s1`)).toBeTruthy()
        store.removeExpenseById('s1', -1)
        await flush(1000)
        expect(db.get(`trips/${id}/expenses/s1`)).toBeUndefined()
        expect(store.expenses.some(e => e.id === 's1')).toBe(false)
        await flush(2000)
        expect(store.expenses.some(e => e.id === 's1')).toBe(false)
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
        freshPinia()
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
        freshPinia()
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

    describe('回收桶（雲端行程）', () => {
        const shareWith = (id: string, more: Record<string, unknown> = {}) => {
            const main = db.get(`trips/${id}`)
            remoteWrite(`trips/${id}`, { ...main, memberIds: ['u1', 'u2'], members: { ...main.members, u2: { role: 'member', name: '小美' } }, ...more })
        }
        const DAY = 86400_000

        it('丟進回收桶：內容都還在，只留擁有者，清單看不到；還原後旅伴和內容都回來', async () => {
            const { id, list, store } = await setupUploaded()
            await watchCloudTrips()
            shareWith(id)
            const days = childrenOf(`trips/${id}/days`).length
            await trashTrip(id)
            await flush()
            const main = db.get(`trips/${id}`)
            expect(main.memberIds).toEqual(['u1'])
            expect(main.trashed).toMatchObject({ memberIds: ['u1', 'u2'], archivedAt: null })
            expect(main.archivedAt).toBeTruthy()
            expect(childrenOf(`trips/${id}/days`)).toHaveLength(days)
            expect(list.trips.some(t => t.id === id)).toBe(false)
            expect(list.trash).toEqual([expect.objectContaining({ id, cloud: true, memberCount: 2 })])
            expect(store.id).toBe(list.activeTripId)

            await restoreTrip(id)
            await flush()
            const back = db.get(`trips/${id}`)
            expect(back.memberIds).toEqual(['u1', 'u2'])
            expect(back.trashed).toBeUndefined()
            expect(back.archivedAt).toBeUndefined()
            expect(list.trash).toEqual([])
            expect(list.trips.find(t => t.id === id)).toMatchObject({ memberCount: 2, archivedAt: undefined })
        })

        /** 再打開這趟：內容要從雲端拿回來，不能把雲端清空 */
        const reopen = async (id: string) => {
            const list = useTripListStore(), store = useTripStore()
            list.setActiveTrip(id)
            store.loadData(id)
            await syncActiveTrip()
            await flush(1300)
            return store
        }

        it('還原後再打開：雲端的行程和記帳都在，不會被空白的蓋掉', async () => {
            const { id, store } = await setupUploaded()
            await watchCloudTrips()
            const days = store.days.length, expenses = store.expenses.length
            await trashTrip(id)
            await syncActiveTrip()
            await restoreTrip(id)
            await reopen(id)
            expect(childrenOf(`trips/${id}/days`)).toHaveLength(days)
            expect(childrenOf(`trips/${id}/expenses`)).toHaveLength(expenses)
            expect(store.days).toHaveLength(days)
            expect(store.expenses).toHaveLength(expenses)
        })

        it('旅伴那邊行程消失又回來（還原、移除後再加回來）：打開也不會清空雲端', async () => {
            const { id, store } = await setupUploaded()
            await watchCloudTrips()
            const main = db.get(`trips/${id}`), days = store.days.length
            const shared = { ...main, ownerId: 'u9', memberIds: ['u9', 'u1'], members: { u9: { role: 'owner', name: '擁有者' }, u1: { role: 'member', name: '我', canEdit: true, canExpense: true } } }
            remoteWrite(`trips/${id}`, shared)
            remoteWrite(`trips/${id}`, { ...shared, memberIds: ['u9'] })
            await syncActiveTrip()
            expect(useTripListStore().trips.some(t => t.id === id)).toBe(false)
            remoteWrite(`trips/${id}`, shared)
            await reopen(id)
            expect(childrenOf(`trips/${id}/days`)).toHaveLength(days)
            expect(store.days).toHaveLength(days)
        })

        it('這台沒有內容、卻留著舊的同步紀錄（舊版留下的）：以雲端為準', async () => {
            const { id, store } = await setupUploaded()
            const days = store.days.length
            stopTripSync()
            localStorage.removeItem(getTripStorageKey(id))
            await reopen(id)
            expect(childrenOf(`trips/${id}/days`)).toHaveLength(days)
            expect(store.days).toHaveLength(days)
        })

        it('原本就封存的，還原後還是封存', async () => {
            const { id, list } = await setupUploaded()
            shareWith(id, { archivedAt: '2026-01-01T00:00:00.000Z', archivedBy: 'u1' })
            await trashTrip(id)
            expect(db.get(`trips/${id}`)).toMatchObject({ trashed: { archivedAt: '2026-01-01T00:00:00.000Z' }, memberIds: ['u1'] })
            expect(db.get(`trips/${id}`).archivedAt).toBeTruthy()
            await refreshCloudTrips()
            await restoreTrip(id)
            await refreshCloudTrips()
            expect(db.get(`trips/${id}`)).toMatchObject({ memberIds: ['u1', 'u2'], archivedAt: '2026-01-01T00:00:00.000Z' })
            expect(list.trips.find(t => t.id === id)?.archivedAt).toBe('2026-01-01T00:00:00.000Z')
        })

        it('在回收桶期間退出的旅伴，還原時不會加回來', async () => {
            const { id } = await setupUploaded()
            shareWith(id)
            await trashTrip(id)
            const main = db.get(`trips/${id}`)
            delete main.members.u2
            await restoreTrip(id)
            expect(db.get(`trips/${id}`).memberIds).toEqual(['u1'])
        })

        it('旅伴不能丟進回收桶', async () => {
            const { id, list } = await setupUploaded()
            list.trips.find(t => t.id === id)!.role = 'member'
            await expect(trashTrip(id)).rejects.toThrow('擁有者')
            expect(db.get(`trips/${id}`).trashed).toBeUndefined()
        })

        it('30 天內不動，滿 30 天才永久刪除；也可以自己先永久刪除', async () => {
            const { id, list } = await setupUploaded()
            await trashTrip(id)
            await sweepTrash(Date.now() + 29 * DAY)
            expect(db.has(`trips/${id}`)).toBe(true)
            await sweepTrash(Date.now() + 31 * DAY)
            expect([...db.keys()].filter(k => k.startsWith(`trips/${id}`))).toEqual([])
            expect(list.trash).toEqual([])

            const again = await uploadLocalTrip(list.activeTripId)
            list.createTrip('另一趟')
            await trashTrip(again)
            await purgeTrip(again)
            expect(db.has(`trips/${again}`)).toBe(false)
        })

        it('刪除帳號時，回收桶裡的雲端行程也一起刪', async () => {
            const { id } = await setupUploaded()
            await trashTrip(id)
            expect(await deleteAllOwnedCloudTrips()).toBe(1)
            expect([...db.keys()].filter(k => k.startsWith(`trips/${id}`))).toEqual([])
        })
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
        // 改回本機後可以再上傳（這趟是從範例上傳的，標示還在，不會主動提醒）
        expect(meta.example).toBe(true)
        list.unmarkExample(localId)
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

    it('範例行程改過也不列入要上傳的本機行程，自己的才列', async () => {
        const list = useTripListStore()
        list.loadIndex()
        const store = useTripStore()
        store.loadData(list.activeTripId)
        expect(localOnlyTrips()).toEqual([])
        store.title = '我改過了'
        store.saveData()
        expect(localOnlyTrips()).toEqual([])
        const mine = list.createTrip('京都')
        store.initBlankTrip(mine, '京都')
        expect(localOnlyTrips().map(t => t.id)).toEqual([mine])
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

const user2 = { uid: 'u2', name: '小明', photoURL: '', provider: 'google.com' }

/** 換到另一個人的裝置 */
async function switchToUser2() {
    stopTripSync()
    setCloudUser(null)
    localStorage.clear()
    freshPinia()
    const list = useTripListStore()
    list.loadIndex()
    const store = useTripStore()
    store.loadData(list.activeTripId)
    setCloudUser(user2)
    return { list, store }
}

describe('共用行程：邀請與權限', () => {
    it('擁有者建立邀請，旅伴用連結加入後看到行程，權限照邀請設定', async () => {
        const { id } = await setupUploaded()
        const inv = await createInvite(id, { canEdit: false, canExpense: true, days: 7 })
        expect(db.get(`invites/${inv.code}`).tripId).toBe(id)
        expect((await listInvites(id)).map(i => i.code)).toEqual([inv.code])

        const { list, store } = await switchToUser2()
        await joinTrip(inv.code)
        await flush(100)
        const main = db.get(`trips/${id}`)
        expect(main.memberIds).toEqual(['u1', 'u2'])
        expect(main.members.u2).toMatchObject({ role: 'member', canEdit: false, canExpense: true })
        // 邀請碼不放在旅伴讀得到的主文件
        expect(JSON.stringify(main)).not.toContain(inv.code)
        expect(db.get(`trips/${id}/joins/u2`)).toEqual({ code: inv.code })
        expect(list.activeTripId).toBe(id)
        const meta = list.trips.find(t => t.id === id)!
        expect(meta).toMatchObject({ cloud: true, role: 'member', canEdit: false, canExpense: true, memberCount: 2 })
        expect(store.id).toBe(id)
        expect(store.canEditTrip).toBe(false)
        expect(store.canEditExpenses).toBe(true)
        expect(membersSyncState.members.map(m => m.uid)).toEqual(['u1', 'u2'])
    })

    it('只能記帳的成員：記帳會上傳，改行程被擋下', async () => {
        const { id } = await setupUploaded()
        const inv = await createInvite(id, { canEdit: false, canExpense: true, days: 7 })
        const { store } = await switchToUser2()
        await joinTrip(inv.code)
        await flush(100)
        const before = JSON.stringify(db.get(`trips/${id}/days/d000`))
        store.addExpenseRecord({ id: 'x9', title: '拉麵', amount: 1200, currency: 'JPY', category: 'food', date: '2026-09-10', payer: '我', split: ['我'] })
        store.addDay()
        await flush(1000)
        expect(db.get(`trips/${id}/expenses/x9`)?.title).toBe('拉麵')
        expect(db.get(`trips/${id}/expenses/x9`)?.createdBy).toBe('u2')
        expect(JSON.stringify(db.get(`trips/${id}/days/d000`))).toBe(before)
        // 直接改資料（繞過 store 的檢查）也不會送出，而且會被改回雲端版本
        const dayCount = store.days.length
        store.days.push({ ...store.days[0], events: [] })
        store.saveData()
        await flush(1000)
        expect(store.days.length).toBe(dayCount)
        expect(db.has(`trips/${id}/days/d00${dayCount}`)).toBe(false)
    })

    it('作廢的邀請不能加入；擁有者可改權限、移除成員；成員可以自己退出', async () => {
        const { id } = await setupUploaded()
        const bad = await createInvite(id, { canEdit: true, canExpense: true, days: 7 })
        await revokeInvite(bad.code)
        const good = await createInvite(id, { canEdit: true, canExpense: true, days: 7 })

        const { list } = await switchToUser2()
        expect(db.has(`invites/${bad.code}`)).toBe(false)
        await expect(joinTrip(bad.code)).rejects.toThrow('找不到這個邀請')
        await joinTrip(good.code)
        await flush(100)
        expect(list.trips.find(t => t.id === id)?.canEdit).toBe(true)

        // 擁有者把權限改成只能看
        await updateMemberPerms(id, 'u2', { canEdit: false, canExpense: false })
        await flush(100)
        expect(list.trips.find(t => t.id === id)).toMatchObject({ canEdit: false, canExpense: false })

        await leaveTrip(id)
        await flush(100)
        expect(db.get(`trips/${id}`).memberIds).toEqual(['u1'])
        expect(db.get(`trips/${id}`).members.u2).toBeUndefined()
        expect(list.trips.some(t => t.id === id)).toBe(false)

        // 再加入一次，被擁有者移除後清單也會拿掉
        await joinTrip(good.code)
        await flush(100)
        expect(list.trips.some(t => t.id === id)).toBe(true)
        await removeMember(id, 'u2')
        await flush(100)
        expect(db.get(`trips/${id}`).joinAfter.u2 >= db.get(`invites/${good.code}`).createdAt).toBe(true)
        expect(list.trips.some(t => t.id === id)).toBe(false)
    })

    it('改過權限的行程（joinAfter）不會被當成本機改過：不重寫，也不跳沒有權限', async () => {
        const { id, store } = await setupUploaded()
        const main = db.get(`trips/${id}`)
        remoteWrite(`trips/${id}`, { ...main, memberIds: ['u1', 'u2'], members: { ...main.members, u2: { role: 'member', canEdit: true, canExpense: true } }, joinAfter: { u2: '2027-01-01T00:00:00.000Z' }, updatedAt: '旅伴寫的' })
        await flush(1300)
        expect(db.get(`trips/${id}`).updatedAt).toBe('旅伴寫的')
        store.startDate = '2027-05-05'
        store.saveData()
        await flush(1300)
        expect(db.get(`trips/${id}`)).toMatchObject({ startDate: '2027-05-05', joinAfter: { u2: '2027-01-01T00:00:00.000Z' } })
    })

    it('有旅伴加入時，名單上擁有者的「我」換成他的名字', async () => {
        const { id, store } = await setupUploaded()
        setCloudUser({ ...user, name: '小明' })
        const main = db.get(`trips/${id}`), me = main.members.u1
        const base = { ...main, travelers: ['ta'], travelerNames: { ta: '我' } }
        remoteWrite(`trips/${id}`, base)
        await flush(1000)
        expect(db.get(`trips/${id}`).travelerNames).toEqual({ ta: '我' })

        // 旅伴先選走「我」：不要改
        remoteWrite(`trips/${id}`, { ...base, memberIds: ['u1', 'u2'], members: { u1: me, u2: { role: 'member', canEdit: true, canExpense: true, travelerId: 'ta' } } })
        await flush(1000)
        expect(db.get(`trips/${id}`).travelerNames).toEqual({ ta: '我' })

        remoteWrite(`trips/${id}`, { ...base, memberIds: ['u1', 'u2'], members: { u1: me, u2: { role: 'member', canEdit: true, canExpense: true } } })
        await flush(1000)
        expect(db.get(`trips/${id}`).travelerNames.ta).toBe('小明')
        expect(db.get(`trips/${id}`).members.u1.travelerId).toBe('ta')
        expect(store.nameOf('ta')).toBe('小明')
    })

    it('擁有者打開行程時，主文件上的舊邀請碼會作廢並清掉', async () => {
        const { id } = await setupUploaded()
        await flush(100)
        const used = await createInvite(id, { canEdit: true, canExpense: true, days: 7 })
        const unused = await createInvite(id, { canEdit: false, canExpense: false, days: 7 })
        const main = db.get(`trips/${id}`)
        remoteWrite(`trips/${id}`, { ...main, memberIds: ['u1', 'u2'], members: { ...main.members, u2: { role: 'member', canEdit: true, canExpense: true, inviteCode: used.code } } })
        await flush(200)
        expect(db.get(`trips/${id}`).members.u2).toEqual({ role: 'member', canEdit: true, canExpense: true })
        expect(db.has(`invites/${used.code}`)).toBe(false)
        expect(db.has(`invites/${unused.code}`)).toBe(true)
    })

    it('舊行程裡的「AI 智能匯入教學」，擁有者打開就從雲端拿掉，其他攻略不動', async () => {
        const { id, store } = await setupUploaded()
        await flush(100)
        const g = { color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '' }, status: 'want_to_go' }
        remoteWrite(`trips/${id}/guides/gx`, { ...g, id: 'gx', _key: '測試島', _order: 1 })
        remoteWrite(`trips/${id}/guides/guide_ai_tutorial`, { ...g, id: 'guide_ai_tutorial', _key: 'AI 智能匯入教學', _order: 2 })
        await flush(1500)
        expect(Object.keys(store.attractionGuides)).toContain('測試島')
        expect(Object.keys(store.attractionGuides)).not.toContain('AI 智能匯入教學')
        expect(db.has(`trips/${id}/guides/guide_ai_tutorial`)).toBe(false)
        expect(db.has(`trips/${id}/guides/gx`)).toBe(true)
    })

    it('擁有者編輯行程主文件時不會蓋掉剛加入的成員', async () => {
        const { id, store } = await setupUploaded()
        await flush(100)
        // 旅伴在擁有者裝置還沒收到之前加入
        const main = db.get(`trips/${id}`)
        db.set(`trips/${id}`, { ...main, memberIds: ['u1', 'u2'], members: { ...main.members, u2: { role: 'member', canEdit: true, canExpense: true } } })
        store.title = '改名'
        store.saveData()
        await flush(1000)
        expect(db.get(`trips/${id}`).title).toBe('改名')
        expect(db.get(`trips/${id}`).memberIds).toEqual(['u1', 'u2'])
    })
})

describe('結算鎖定', () => {
    /** 等旅伴名字轉成 ID 的那次上傳做完，不然會混進「還沒上傳的修改」裡 */
    const settled = async () => {
        const r = await setupUploaded()
        await flush(1200)
        lunch.payer = r.store.travelers[0]
        lunch.involved = [r.store.travelers[0]]
        return r
    }
    it('結算鎖定跟著雲端主文件；鎖定時本機記帳的修改留在這台，不會一直上傳失敗', async () => {
        const { store, id } = await settled()
        const lock = { lockedAt: '2026-09-15T00:00:00Z', currency: 'JPY', transfers: [{ from: '我', to: '小美', amount: 100 }], paid: {} }
        remoteWrite(`trips/${id}`, { ...db.get(`trips/${id}`), settlement: lock })
        await flush(100)
        expect(store.settlement).toEqual(lock)
        // 別人剛結算，這台在收到之前記了一筆（直接改 state 模擬還沒送出的修改）：不上傳，也不能丟掉
        store.expenses.push({ id: 'late', title: '晚到', amount: 1, currency: 'JPY', category: 'food', date: '', payer: store.travelers[0], split: [] } as any)
        store.saveData()
        await flush(1000)
        expect(db.get(`trips/${id}/expenses/late`)).toBeUndefined()
        expect(store.expenses.some(e => e.id === 'late')).toBe(true)
        expect(syncState.heldExpenses).toBe(1)
        // 主文件的內容同步不會蓋掉 settlement
        store.title = '改標題'
        store.saveData()
        await flush(1000)
        expect(db.get(`trips/${id}`).settlement).toEqual(lock)
        remoteWrite(`trips/${id}`, (({ settlement, ...rest }) => rest)(db.get(`trips/${id}`)))
        await flush(100)
        expect(store.settlement).toBeNull()
        // 取消結算後自動補送
        await flush(1000)
        expect(db.get(`trips/${id}/expenses/late`)?.amount).toBe(1)
        expect(syncState.heldExpenses).toBe(0)
    }, 15000)

    const denied = () => Object.assign(new Error('denied'), { code: 'permission-denied' })
    const lunch = { id: 'late', title: '地鐵上記的', amount: 1200, currency: 'JPY', category: 'food', date: '', payer: '我', split: [], splitMethod: 'average', involved: ['我'] } as any
    const lockDoc = { lockedAt: '2026-09-15T00:00:00Z', currency: 'JPY', transfers: [], paid: {} }

    it('離線記的帳，連上時才發現旅伴已經結算：留著，取消結算後補送', async () => {
        const { store, id } = await settled()
        commitFails = () => {
            commitFails = null
            remoteWrite(`trips/${id}`, { ...db.get(`trips/${id}`), settlement: lockDoc })
            return denied()
        }
        store.addExpenseRecord(lunch)
        await flush(2200)
        expect(db.has(`trips/${id}/expenses/late`)).toBe(false)
        expect(store.expenses.some(e => e.id === 'late')).toBe(true)
        expect(syncState.heldExpenses).toBe(1)
        expect(syncState.status).not.toBe('error')
        await unlockSettlement()
        await flush(1200)
        expect(db.get(`trips/${id}/expenses/late`)?.amount).toBe(1200)
    }, 15000)

    it('拒絕的回覆比「已經結算」先到：不會把記帳當成被刪掉，也不會一直重送', async () => {
        const { store, id } = await settled()
        let tries = 0
        commitFails = () => { tries++; return denied() }
        store.addExpenseRecord(lunch)
        await flush(1000)
        // 雲端別的地方有動靜，這台重新合併
        remoteWrite(`trips/${id}/expenses/other`, { ...lunch, id: 'other', _o: 1 })
        await flush(2000)
        expect(store.expenses.map(e => e.id)).toEqual(expect.arrayContaining(['late', 'other']))
        expect(tries).toBe(1)
        expect(syncState.status).toBe('error')
        // 主文件（結算狀態）到了：改成留著等解鎖
        commitFails = null
        remoteWrite(`trips/${id}`, { ...db.get(`trips/${id}`), settlement: lockDoc })
        await flush(1200)
        expect(syncState.heldExpenses).toBe(1)
        expect(db.has(`trips/${id}/expenses/late`)).toBe(false)
        // 取消結算後主文件變回跟被拒絕時一模一樣，還是要補送
        remoteWrite(`trips/${id}`, (({ settlement, ...rest }) => rest)(db.get(`trips/${id}`)))
        await flush(1200)
        expect(db.get(`trips/${id}/expenses/late`)?.amount).toBe(1200)
    }, 15000)

    it('離線記完就關掉 App，沒送到雲端：重新打開不會不見，會補送', async () => {
        const { list, store, id } = await settled()
        commitHangs = true
        store.addExpenseRecord(lunch)
        await flush(1000)
        // 關掉 App：記憶體沒了，只剩 localStorage；雲端從來沒收到
        stopTripSync()
        commitHangs = false
        expect(db.has(`trips/${id}/expenses/late`)).toBe(false)
        freshPinia()
        const again = useTripStore(), l2 = useTripListStore()
        l2.loadIndex()
        again.loadData(list.activeTripId)
        await syncActiveTrip()
        await flush(1200)
        expect(again.expenses.some(e => e.id === 'late')).toBe(true)
        expect(db.get(`trips/${id}/expenses/late`)?.amount).toBe(1200)
    }, 15000)

    it('兩人同時記帳：自己那筆送出、還沒回來時收到旅伴的，不會把自己的弄丟', async () => {
        const { store, id } = await settled()
        commitHangs = true
        store.addExpenseRecord(lunch)
        await flush(1000)
        // 自己的還在路上，旅伴的先到
        remoteWrite(`trips/${id}/expenses/theirs`, { ...lunch, id: 'theirs', _o: 9 })
        await flush(1000)
        expect(store.expenses.map(e => e.id)).toEqual(expect.arrayContaining(['late', 'theirs']))
        expect(db.has(`trips/${id}/expenses/theirs`)).toBe(true)
        commitHangs = false
    }, 15000)

    it('旅伴真的刪掉的記帳：這台照樣跟著刪，不會救回來', async () => {
        const { store, id } = await settled()
        store.addExpenseRecord(lunch)
        await flush(1000)
        expect(db.has(`trips/${id}/expenses/late`)).toBe(true)
        remoteWrite(`trips/${id}/expenses/late`, null)
        await flush(1200)
        expect(store.expenses.some(e => e.id === 'late')).toBe(false)
        expect(db.has(`trips/${id}/expenses/late`)).toBe(false)
    }, 15000)

    it('旅伴趁這台關掉 App 時刪掉的記帳：打開後也不會救回來（沒有排序值的舊版資料也一樣）', async () => {
        for (const old of [false, true]) {
            const { list, store, id } = await settled()
            store.addExpenseRecord(lunch)
            await flush(1000)
            stopTripSync()
            db.delete(`trips/${id}/expenses/late`)
            if (old) localStorage.removeItem('easy_trip_orders_v1:' + id)
            freshPinia()
            const again = useTripStore(), l2 = useTripListStore()
            l2.loadIndex()
            again.loadData(list.activeTripId)
            expect(again.expenses.some(e => e.id === 'late')).toBe(true)
            await syncActiveTrip()
            await flush(1200)
            expect(again.expenses.some(e => e.id === 'late')).toBe(false)
            expect(db.has(`trips/${id}/expenses/late`)).toBe(false)
            stopTripSync(); db.clear(); listeners = []; localStorage.clear(); freshPinia()
        }
    }, 20000)

    it('沒有網路不能結算；剛記的那筆會先送出去再鎖', async () => {
        const { store, id } = await settled()
        const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        await expect(lockSettlement([], 'JPY')).rejects.toThrow('網路')
        online.mockRestore()
        expect(store.settlement).toBeNull()
        store.addExpenseRecord(lunch)
        await lockSettlement([{ from: '我', to: '小美', amount: 12.345 }], 'USD')
        await flush(1000)
        expect(db.get(`trips/${id}/expenses/late`)?.amount).toBe(1200)
        expect(db.get(`trips/${id}`).settlement.transfers).toEqual([{ from: '我', to: '小美', amount: 12.35 }])
    }, 15000)
})

describe('兩個人改同一筆帳', () => {
    const online = (v: boolean) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true })
    /** 雲端和這台都有同一筆：拉麵 8000 */
    const shared = async () => {
        const { store, id } = await setupUploaded()
        await flush(1200)
        const [a] = store.travelers
        store.addExpenseRecord({ id: 'x', title: '拉麵', amount: 8000, currency: 'JPY', category: 'food', date: '', payer: a, split: [], splitMethod: 'average', involved: [a] } as any)
        await flush(1200)
        const path = `trips/${id}/expenses/x`
        expect(db.get(path).amount).toBe(8000)
        return {
            store, path, mine: () => store.expenses.find(e => e.id === 'x')!,
            edit: (o: any) => store.updateExpense('x', -1, { ...store.expenses.find(e => e.id === 'x')!, ...o }),
            theirs: (o: any) => remoteWrite(path, { ...db.get(path), ...o }),
            /** 雲端已經變了，但通知還沒到這台 */
            quietly: (o: any) => db.set(path, { ...db.get(path), ...o })
        }
    }

    it('我改名稱、旅伴改金額：兩個都留下', async () => {
        const { path, mine, edit, theirs } = await shared()
        edit({ title: '一蘭' })
        theirs({ amount: 1 })
        await flush(1500)
        expect(db.get(path)).toMatchObject({ title: '一蘭', amount: 1 })
        expect(mine()).toMatchObject({ title: '一蘭', amount: 1 })
        expect(expenseClashes.list).toEqual([])
    }, 15000)

    it('都改金額：先存的不被蓋掉，我的留著讓我選；選「改用我的」才換', async () => {
        const { path, mine, edit, quietly } = await shared()
        quietly({ amount: 9000 })
        edit({ amount: 7000 })
        await flush(1500)
        expect(db.get(path).amount).toBe(9000)
        expect(mine().amount).toBe(9000)
        expect(expenseClashes.list).toMatchObject([{ id: 'x', mine: { amount: 7000 } }])
        const w = mountCard()
        expect(w.text()).toContain('9,000')
        expect(w.text()).toContain('7,000')
        await w.find('[data-test="clash-mine-x"]').trigger('click')
        await flush(1500)
        expect(db.get(path).amount).toBe(7000)
        expect(mine().amount).toBe(7000)
        expect(w.find('[data-test="expense-clash"]').exists()).toBe(false)
    }, 15000)

    it('沒網路時改的，連上才發現旅伴改過：一樣不蓋掉', async () => {
        const { path, mine, edit, quietly } = await shared()
        online(false)
        try {
            edit({ amount: 7000, title: '一蘭' })
            await flush(1200)
            expect(db.get(path).amount).toBe(8000)
            quietly({ amount: 9000 })
        } finally { online(true) }
        window.dispatchEvent(new Event('online'))
        await flush(1500)
        expect(db.get(path)).toMatchObject({ amount: 9000, title: '一蘭' })
        expect(mine()).toMatchObject({ amount: 9000, title: '一蘭' })
        expect(expenseClashes.list[0].mine.amount).toBe(7000)
    }, 15000)

    it('我刪掉、旅伴剛改過：先不刪；我改過、旅伴刪掉：留著我的', async () => {
        const { store, path, mine, edit, quietly } = await shared()
        quietly({ amount: 9000 })
        store.removeExpenseById('x', -1)
        await flush(1500)
        expect(db.get(path).amount).toBe(9000)
        expect(mine().amount).toBe(9000)
        db.delete(path)
        edit({ amount: 500 })
        await flush(1500)
        expect(db.get(path).amount).toBe(500)
        expect(mine().amount).toBe(500)
    }, 15000)

    it('沒人動過就照常改、照常刪；一時連不上會留著再試', async () => {
        const { store, path, edit } = await shared()
        commitFails = () => { commitFails = null; return Object.assign(new Error('x'), { code: 'unavailable' }) }
        edit({ amount: 100 })
        await flush(1200)
        expect(db.get(path).amount).toBe(8000)
        expect(syncState.status).toBe('syncing')
        window.dispatchEvent(new Event('online'))
        await flush(1200)
        expect(db.get(path).amount).toBe(100)
        expect(syncState.status).toBe('synced')
        store.removeExpenseById('x', -1)
        await flush(1200)
        expect(db.has(path)).toBe(false)
    }, 15000)

    it('表單開著時旅伴改了：只存我動過的欄位', async () => {
        const { store, mine, theirs } = await shared()
        const opened = JSON.parse(JSON.stringify(mine()))
        theirs({ amount: 9000 })
        await flush(200)
        store.updateExpense('x', -1, { ...opened, title: '一蘭', customShares: { [store.travelers[0]]: 0 } }, opened)
        expect(mine()).toMatchObject({ amount: 9000, title: '一蘭' })
        store.updateExpense('x', -1, { ...opened, amount: 7000 }, opened)
        expect(mine().amount).toBe(9000)
        expect(expenseClashes.list[0].mine.amount).toBe(7000)
    }, 15000)

    it('結算前合進旅伴的修改：請使用者看過新金額再按', async () => {
        const { store, id, edit, quietly } = { ...(await shared()), id: useTripStore().id }
        quietly({ amount: 9000 })
        edit({ title: '一蘭' })
        await expect(lockSettlement([], 'JPY')).rejects.toThrow('金額已經更新')
        expect(store.settlement).toBeFalsy()
        expect(db.get(`trips/${id}`).settlement).toBeFalsy()
    }, 15000)
})

describe('兩個人改同一趟行程', () => {
    const online = (v: boolean) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true })
    const stop = (id: string, time: string, o: any = {}) => ({ id, time, title: id, category: 'sightseeing', location: '', ...o })
    /** 兩天、一個清單分類，雲端和這台都一樣 */
    const shared = async () => {
        const { store, id } = await setupUploaded()
        store.days = [
            { dateStr: '', events: [stop('a', '09:00'), stop('b', '12:00')] },
            { dateStr: '', events: [stop('c', '10:00')] }
        ] as any
        store.checklists = [{ id: 'k1', name: '衣物', items: [{ id: 'i1', text: '外套', checked: false }, { id: 'i2', text: '襪子', checked: false }] }] as any
        store.saveData()
        await flush(1200)
        const root = `trips/${id}`, list = [...db.keys()].find(k => k.startsWith(`${root}/checklists/`) && JSON.stringify(db.get(k)).includes('外套'))!
        const day = (i: number) => `${root}/days/d00${i}`
        expect(db.get(day(0)).events.map((e: any) => e.id)).toEqual(['a', 'b'])
        const change = (path: string, fn: (d: any) => void) => { const d = clone(db.get(path)); fn(d); return { ...d, updatedBy: 'u2' } }
        return {
            store, id, root, list, day,
            edit: (i: number, eid: string, o: any) => store.updateEvent(i, eid, { ...store.days[i].events.find(e => e.id === eid)!, ...o }),
            theirs: (path: string, fn: (d: any) => void) => remoteWrite(path, change(path, fn)),
            /** 雲端已經變了，但通知還沒到這台 */
            quietly: (path: string, fn: (d: any) => void) => { db.set(path, change(path, fn)) },
            notes: () => useNotificationStore().notifications.map((n: any) => n.message as string)
        }
    }

    it.each([['通知先到', false], ['通知還沒到', true]])('同一天改不同站、同一站改不同格：都留下（%s）', async (_n, quiet) => {
        const x = await shared()
        x.edit(0, 'a', { title: '神社' })
        x.edit(0, 'b', { notes: '要排隊' })
        ;(quiet ? x.quietly : x.theirs)(x.day(0), d => { d.events[1].time = '13:00'; d.events.push(stop('new', '18:00')) })
        await flush(2500)
        const want = [{ id: 'a', title: '神社' }, { id: 'b', time: '13:00', notes: '要排隊' }, { id: 'new' }]
        expect(db.get(x.day(0)).events).toMatchObject(want)
        expect(x.store.days[0].events).toMatchObject(want)
        expect(x.notes().join()).toContain('Day 1')
        expect(syncState.status).toBe('synced')
    }, 15000)

    it('同一格都改：留後送出的，並告訴我旅伴填什麼', async () => {
        const x = await shared()
        x.edit(0, 'b', { time: '11:30' })
        x.quietly(x.day(0), d => { d.events[1].time = '12:30' })
        await flush(2500)
        expect(db.get(x.day(0)).events[1].time).toBe('11:30')
        expect(x.notes().join()).toMatch(/「b」的時間.*11:30.*12:30/)
    }, 15000)

    it('沒網路時改的留在這台，連上後跟旅伴的合起來再送', async () => {
        const x = await shared()
        online(false)
        try {
            x.edit(0, 'a', { title: '神社' })
            await flush(1200)
            expect(syncState.status).toBe('offline')
            x.quietly(x.day(0), d => { d.events[1].title = '拉麵' })
        } finally { online(true) }
        window.dispatchEvent(new Event('online'))
        await flush(2500)
        expect(db.get(x.day(0)).events.map((e: any) => e.title)).toEqual(['神社', '拉麵'])
    }, 15000)

    it('同一個清單分類：我打勾、旅伴加東西，都留下', async () => {
        const x = await shared()
        const item = x.store.checklists[0].items[0]
        item.checked = true
        x.store.saveData()
        x.quietly(x.list, d => { d.items.push({ id: 'i3', text: '帽子', checked: false }) })
        await flush(2500)
        expect(db.get(x.list).items).toMatchObject([{ text: '外套', checked: true }, { text: '襪子' }, { text: '帽子' }])
    }, 15000)

    it('我改標題、旅伴改預算和加備案：都留下，成員名單不動', async () => {
        const x = await shared()
        const members = clone(db.get(x.root).members)
        x.store.title = '九州'
        x.store.saveData()
        x.quietly(x.root, d => { d.backups = [stop('z', '')]; d.settings = { ...d.settings, total: 5 } })
        await flush(2500)
        expect(db.get(x.root)).toMatchObject({ title: '九州', backups: [{ id: 'z' }], settings: { total: 5 }, members })
        expect(x.store.backups.map(b => b.id)).toEqual(['z'])
    }, 15000)

    it('自己連續改很多次、存的時候又改：不會誤以為是旅伴改的', async () => {
        const x = await shared()
        const before = x.notes().length
        for (const t of ['1', '2', '3']) { x.edit(0, 'a', { title: t }); await flush(850) }
        await flush(1200)
        expect(db.get(x.day(0)).events[0].title).toBe('3')
        expect(x.notes().length).toBe(before)
    }, 15000)
})

describe('封存', () => {
    const mainOf = (id: string) => db.get(`trips/${id}`)

    it('擁有者封存：先送出還沒上傳的修改，之後不能改；解除後又能改', async () => {
        const { list, store, id } = await setupUploaded()
        store.updateTripInfo('封存前改的', store.startDate)
        await setTripArchived(id, true)
        await flush(100)
        expect(mainOf(id).title).toBe('封存前改的')
        expect(mainOf(id)).toMatchObject({ archivedBy: 'u1', archivedAt: expect.any(String) })
        expect(list.trips.find(t => t.id === id)?.archivedAt).toBe(mainOf(id).archivedAt)
        expect([store.isArchived, store.canEditTrip, store.canEditExpenses, store.hasEditRole]).toEqual([true, false, false, true])
        const days = store.days.length
        store.addDay()
        store.addExpenseRecord({ id: 'x9', title: '補記', amount: 1, currency: 'JPY', category: 'food', date: '', payer: '我', split: ['我'] })
        expect(store.days.length).toBe(days)
        expect(store.expenses.some(e => e.id === 'x9')).toBe(false)
        await setTripArchived(id, false)
        await flush(100)
        expect('archivedAt' in mainOf(id)).toBe(false)
        expect(store.canEditTrip).toBe(true)
    })

    it('別人封存時還沒上傳的修改：留在這台、不上傳，解除封存後自動補送', async () => {
        const { store, id } = await setupUploaded()
        store.days[0].events.push({ id: 'offline', title: '離線加的', time: '10:00', category: 'fun' } as any)
        remoteWrite(`trips/${id}`, { ...mainOf(id), archivedAt: '2026-09-20T00:00:00Z' })
        await flush(100)
        store.saveData()
        await flush(1000)
        const has = (d: any) => (d.events || []).some((e: any) => e.id === 'offline')
        expect(has(store.days[0])).toBe(true)
        expect(has(db.get(`trips/${id}/days/d000`))).toBe(false)
        remoteWrite(`trips/${id}`, (({ archivedAt, ...rest }) => rest)(mainOf(id)))
        await flush(1000)
        expect(has(db.get(`trips/${id}/days/d000`))).toBe(true)
    }, 15000)

    it('離線排隊的修改連上後被封存擋下：不會被雲端版本蓋掉', async () => {
        const { store, id } = await setupUploaded()
        commitFails = () => {
            // 連上網路時才知道已經封存，雲端拒絕這批寫入
            // 封存後每次都會被拒絕
            commitFails = () => Object.assign(new Error('denied'), { code: 'permission-denied' })
            remoteWrite(`trips/${id}`, { ...mainOf(id), archivedAt: '2026-09-20T00:00:00Z' })
            return Object.assign(new Error('denied'), { code: 'permission-denied' })
        }
        store.addExpenseRecord({ id: 'late', title: '晚到', amount: 1, currency: 'JPY', category: 'food', date: '', payer: '我', split: ['我'] })
        await flush(1200)
        expect(db.has(`trips/${id}/expenses/late`)).toBe(false)
        expect(store.expenses.some(e => e.id === 'late')).toBe(true)
        expect(syncState.status).not.toBe('error')
    }, 15000)

    it('封存後還能標記已轉帳，不能結算或取消結算', async () => {
        const { store, id } = await setupUploaded()
        await lockSettlement([{ from: '我', to: '小美', amount: 100 }], 'JPY')
        await setTripArchived(id, true)
        await flush(100)
        expect(await unlockSettlement()).toBe(false)
        expect(await setTransferPaid(0, true)).toBe(true)
        expect(mainOf(id).settlement.paid['0'].by).toBe('u1')
        expect(store.settlement?.paid?.['0']).toBeTruthy()
    })

    it('刪除帳號前退出別人的行程：選一起刪只刪自己寫的；選留下就都不動', async () => {
        const { id } = await setupUploaded()
        const inv = await createInvite(id, { canEdit: true, canExpense: true, days: 7 })
        await switchToUser2()
        const mine = ['diary/2027-01-04_u2', 'comments/c2', 'pages/p2', 'pageCode/p2', 'votes/u2'], others = ['diary/2027-01-04_u1', 'comments/c1', 'votes/u1']
        const has = (paths: string[]) => paths.map(p => db.has(`trips/${id}/${p}`))
        for (const erase of [false, true]) {
            await joinTrip(inv.code)
            for (const p of [...mine, ...others]) db.set(`trips/${id}/${p}`, { uid: mine.includes(p) ? 'u2' : 'u1' })
            expect(await leaveAllSharedTrips(erase)).toBe(1)
            expect(has(mine)).toEqual(mine.map(() => !erase))
            expect(has(others)).toEqual(others.map(() => true))
            expect(mainOf(id).memberIds).toEqual(['u1'])
            // 別人放在回收桶裡的，請伺服器處理
            expect(trash.leave).toHaveBeenLastCalledWith(erase)
            expect(trash.photos).toHaveBeenCalledTimes(erase ? 1 : 0)
        }
    })

    it('旅伴不能封存；封存後不能建立邀請', async () => {
        const { id } = await setupUploaded()
        const inv = await createInvite(id, { canEdit: true, canExpense: true, days: 7 })
        await setTripArchived(id, true)
        await expect(createInvite(id, { canEdit: true, canExpense: true, days: 7 })).rejects.toThrow('封存')
        await setTripArchived(id, false)
        await switchToUser2()
        await joinTrip(inv.code)
        await flush(100)
        await expect(setTripArchived(id, true)).rejects.toThrow('擁有者')
    })

    it('本機行程也能封存；上傳、取消同步後還是封存的；封存又結算過的雲端行程刪得掉', async () => {
        const list = useTripListStore()
        list.loadIndex()
        const store = useTripStore()
        store.loadData(list.activeTripId)
        setCloudUser(user)
        await setTripArchived(LEGACY_TRIP_ID, true)
        expect(store.canEditTrip).toBe(false)
        const id = await uploadLocalTrip(LEGACY_TRIP_ID)
        await flush(100)
        expect(mainOf(id).archivedAt).toBeTruthy()
        expect(db.has(`trips/${id}/days/d000`)).toBe(true)
        expect(store.isArchived).toBe(true)
        const localId = await unsyncTrip(id)
        expect([...db.keys()].filter(k => k.startsWith(`trips/${id}`))).toEqual([])
        expect(list.trips.find(t => t.id === localId)?.archivedAt).toBeTruthy()
    })
})
