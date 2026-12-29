// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'

const h = vi.hoisted(() => ({ on: null as any, fail: null as any, sets: [] as any[], visible: null as any }))
vi.mock('../firebase', () => ({ isCloudConfigured: true, getFirebase: async () => ({ db: {} }) }))
vi.mock('firebase/firestore', () => ({
    doc: (_: unknown, ...p: string[]) => p.join('/'),
    collection: (_: unknown, ...p: string[]) => p.join('/'),
    setDoc: async (path: string, body: any) => { h.sets.push({ path, body: JSON.parse(JSON.stringify(body)) }) },
    onSnapshot: (_p: string, _o: unknown, next: any, fail: any) => { h.on = next; h.fail = fail; return () => {} },
}))
vi.mock('../../composables/useScope', async () => {
    const { ref } = await import('vue')
    return { scopeVisible: (h.visible = ref(true)), companions: ref([]) }
})
vi.mock('../cloudSync', async () => {
    const { reactive } = await import('vue')
    return { syncState: reactive({ status: 'synced', tripId: 't1', error: '' }) }
})

import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { startMyLists } from '../myLists'

const item = (id: string, text: string, checked = false) => ({ id, text, checked })
const server = (body: any, meta = {}) => h.on({ metadata: { hasPendingWrites: false, fromCache: false, ...meta }, exists: () => !!body, data: () => body })
const texts = () => useTripStore().checklists.filter(c => c.mine).flatMap(c => c.items.map(i => i.text))

async function start(canEdit = true) {
    const store = useTripStore(), list = useTripListStore()
    store.initBlankTrip('t1', '九州')
    list.trips = [{ id: 't1', title: '九州', cloud: true, role: canEdit ? 'owner' : 'member', canEdit }] as any
    list.activeTripId = 't1'
    store.checklists = [{ id: 'pre-trip', name: '行前準備', items: [item('a', '檢查護照', true), item('b', '訂好機票與住宿')] }] as any
    useAuthStore().user = { uid: 'amy' } as any
    startMyLists()
    await flushPromises()
    await vi.waitFor(() => expect(h.on).toBeTruthy())
    return store
}

describe('我的清單同步', () => {
    beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); Object.assign(h, { on: null, sets: [] }); h.visible.value = true })
    afterEach(() => { useTripListStore().activeTripId = '' })

    it('伺服器確定沒有才分；離線快取、讀不到（規則還沒更新）都不分', async () => {
        const store = await start(), warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        server(null, { fromCache: true })
        h.fail(new Error('permission-denied'))
        await flushPromises()
        expect(store.listsSplit).toBe(false)
        warn.mockRestore()
        server(null)
        await vi.waitFor(() => expect(h.sets).toHaveLength(1))
        expect(texts()).toEqual(['檢查護照'])
        expect(h.sets[0].path).toBe('users/amy/lists/t1')
    })
    it('沒有其他人就不分', async () => {
        h.visible.value = false
        const store = await start()
        server(null)
        await flushPromises()
        expect(store.listsSplit).toBe(false)
    })
    it('只能看的旅伴：等共同準備建好才分', async () => {
        const store = await start(false)
        server(null)
        await flushPromises()
        expect(store.listsSplit).toBe(false)
        store.checklists.push({ id: 'shared-prep', name: '共同準備', shared: true, items: [item('b', '訂好機票與住宿')] })
        await flushPromises()
        expect(store.listsSplit).toBe(true)
    })
    it('剛加又馬上刪：伺服器回音晚到，刪掉的不會跑回來', async () => {
        const store = await start()
        server(null)
        await vi.waitFor(() => expect(h.sets).toHaveLength(1))
        server(h.sets[0].body)
        store.addChecklistItem('pre-trip', '胃藥')
        await vi.waitFor(() => expect(h.sets).toHaveLength(2))
        const id = store.checklists[0].items.slice(-1)[0].id
        store.deleteChecklistItem('pre-trip', id)
        server(h.sets[1].body)
        await flushPromises()
        expect(texts()).toEqual(['檢查護照'])
        expect(h.sets.slice(-1)[0].body.lists[0].items).toHaveLength(1)
    })
    it('兩支手機都加：合在一起再送', async () => {
        const store = await start()
        server(null)
        await vi.waitFor(() => expect(h.sets).toHaveLength(1))
        server(h.sets[0].body)
        const other = JSON.parse(JSON.stringify(h.sets[0].body))
        other.lists[0].items.push(item('z', '另一支加的'))
        store.addChecklistItem('pre-trip', '這支加的')
        server(other)
        await flushPromises()
        expect(texts().sort()).toEqual(['另一支加的', '檢查護照', '這支加的'].sort())
        await vi.waitFor(() => expect(h.sets.slice(-1)[0].body.lists[0].items).toHaveLength(3))
    })
})
