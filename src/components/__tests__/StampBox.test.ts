import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'

const route = reactive({ query: {} as Record<string, string>, path: '/passport' })
const replace = vi.fn((to: { query: Record<string, string> }) => { route.query = to.query })
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace }) }))

/** 最小的 IndexedDB：只有印章盒用到的 open、getAll、put、delete */
const rows = new Map<string, any>()
let failWith: { name: string } | null = null
const later = (fn: () => void) => { setTimeout(fn) }
function fakeIdb() {
    const req = (result: unknown) => { const r: any = { result }; later(() => r.onsuccess?.()); return r }
    const db: any = {
        transaction: () => {
            const tx: any = { error: failWith }
            later(() => (failWith ? tx.onabort?.() : tx.oncomplete?.()))
            tx.objectStore = () => ({
                getAll: () => req([...rows.values()]),
                put: (v: any) => { if (!failWith) rows.set(v.id, v) },
                delete: (id: string) => { rows.delete(id) },
            })
            return tx
        },
    }
    return { open: () => req(db) }
}
vi.stubGlobal('indexedDB', fakeIdb())

import PassportView from '../../views/PassportView.vue'
import { deleteStamp, saveStamp, stampBox, type Stamp } from '../../services/stampBox'

enableAutoUnmount(afterEach)
const stamp = (id: string, name: string, createdAt: string): Stamp => ({ id, name, date: '2027-01-04', frame: 'round', ink: '#B5302A', art: 'data:,a', image: 'data:,i', createdAt })
const stubs = { 'font-awesome-icon': true, PassportMap: true, StampDetailModal: true }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    rows.clear()
    failWith = null
    stampBox.list = []
    stampBox.loaded = false
    route.query = {}
})

describe('印章盒', () => {
    it('護照切到「印章盒」分頁，沒有印章時可以做第一顆', async () => {
        const w = mount(PassportView, { global: { stubs } })
        expect(w.find('[data-test="stamp-box"]').exists()).toBe(false)
        await w.find('[data-test="passport-tab-stamps"]').trigger('click')
        await vi.waitFor(() => expect(w.find('[data-test="stamp-box-empty"]').exists()).toBe(true))
        expect(route.query).toEqual({ tab: 'stamps' })
        expect(w.find('[data-test="passport-backfill"]').exists()).toBe(false)
        await w.find('[data-test="stamp-add"]').trigger('click')
        expect(w.find('[data-test="stamp-maker"]').exists()).toBe(true)
        expect(w.find('[data-test="stamp-save"]').exists()).toBe(false)
    })

    it('從網址直接打開，新的排前面', async () => {
        rows.set('a', stamp('a', '小倉城', '2027-01-04T01:00:00Z'))
        rows.set('b', stamp('b', '門司港', '2027-01-04T03:00:00Z'))
        route.query = { tab: 'stamps' }
        const w = mount(PassportView, { global: { stubs } })
        await vi.waitFor(() => expect(w.findAll('[data-test="stamp-item"]').length).toBe(2))
        expect(w.findAll('[data-test="stamp-item"]').map(x => x.text())).toEqual(['門司港2027.01.04', '小倉城2027.01.04'])
    })

    it('改同一顆不會變兩顆；刪除後清單跟著少', async () => {
        await saveStamp(stamp('a', '小倉城', '2027-01-04T01:00:00Z'))
        await saveStamp({ ...stamp('a', '小倉', '2027-01-04T01:00:00Z') })
        expect(stampBox.list.map(s => s.name)).toEqual(['小倉'])
        await deleteStamp('a')
        expect(stampBox.list).toEqual([])
        expect(rows.size).toBe(0)
    })

    it('空間不足時說清楚，清單不會多出沒存到的印章', async () => {
        failWith = { name: 'QuotaExceededError' }
        await expect(saveStamp(stamp('a', '小倉城', '2027-01-04T01:00:00Z'))).rejects.toThrow('空間不夠')
        await flushPromises()
        expect(stampBox.list).toEqual([])
    })
})
