import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const push = vi.fn(), upload = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('../../services/cloudSync', () => ({ uploadLocalTrip: (id: string) => upload(id), getCloudUser: () => null, notifyLocalSave: vi.fn(), queueSave: vi.fn() }))

import CopyTripModal from '../CopyTripModal.vue'
import { copyDialog, openCopy } from '../../services/copyTrip'
import { getTripStorageKey, useTripListStore } from '../../stores/tripList'
import { useTripStore } from '../../stores/trip'

const saved = { title: '京都', startDate: '2026-11-20', days: [{ dateStr: '', events: [{ title: '清水寺', location: '', category: 'fun', time: '09:00', cost: 0 }] }, { dateStr: '', events: [] }], backups: [], expenses: [{ id: 'e', item: '門票', amount: 1 }], travelers: ['me', 't2'], travelerNames: { me: '我', t2: '小美' } }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    push.mockClear()
    copyDialog.open = false
    const base = { ownerId: 'local', collaborators: [], createdAt: '', updatedAt: '' }
    useTripListStore().trips = [{ ...base, id: 'kyoto', title: '京都' }, { ...base, id: 'far', title: '沒打開過', cloud: true }]
    localStorage.setItem(getTripStorageKey('kyoto'), JSON.stringify(saved))
})
const open = async () => {
    const w = mount(CopyTripModal, { global: { stubs: { 'font-awesome-icon': true } } })
    openCopy()
    await flushPromises()
    return w
}

describe('CopyTripModal', () => {
    it('只列這台裝置讀得到的，先看日期再建立；原本那趟不動', async () => {
        const w = await open(), before = localStorage.getItem(getTripStorageKey('kyoto'))
        expect(w.findAll('[data-test="copy-trip"] option').map(o => o.text())).toEqual(['京都'])
        expect(w.text()).toContain('有 1 趟在這台裝置還沒打開過')
        await w.find('[data-test="copy-start"]').setValue('2028-04-01')
        expect(w.find('[data-test="copy-days"]').text()).toContain('4/2（日）')
        await w.find('[data-test="copy-go"]').trigger('click')
        await flushPromises()

        const store = useTripStore()
        expect(store.title).toBe('京都 再訪')
        expect(store.startDate).toBe('2028-04-01')
        expect(store.days.map(d => d.events.length)).toEqual([1, 0])
        expect(store.expenses).toEqual([])
        expect(store.travelers).toHaveLength(1)
        expect(push).toHaveBeenCalledWith('/')
        expect(copyDialog.open).toBe(false)
        expect(localStorage.getItem(getTripStorageKey('kyoto'))).toBe(before)
        // 重新打開也不會跑出範例的備案
        store.loadData(store.id)
        expect(store.backups).toEqual([])
    })
    it('沒有名稱或出發日不能建立', async () => {
        const w = await open()
        await w.find('[data-test="copy-name"]').setValue(' ')
        expect(w.find('[data-test="copy-go"]').attributes('disabled')).toBeDefined()
    })
})
