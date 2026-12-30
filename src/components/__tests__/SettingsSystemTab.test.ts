import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const said: string[] = []
vi.mock('../settings/dialog', () => ({
    useSettingsDialog: () => ({
        open: (_t: string, message: string, ok: () => void) => { said.push(message); ok() },
        openAlert: (message: string) => { said.push(message) }
    })
}))

import SettingsSystemTab from '../settings/SettingsSystemTab.vue'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { restoreTrip } from '../../services/trash'

const start = () => {
    const list = useTripListStore(), store = useTripStore()
    list.loadIndex()
    store.loadData(list.activeTripId)
    store.title = '我的台南'
    store.saveData()
    const w = mount(SettingsSystemTab, { global: { stubs: { 'font-awesome-icon': true } } })
    return { list, store, w, id: list.activeTripId }
}

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); said.length = 0 })

describe('備份與資料：不會弄丟現在的行程', () => {
    it('載入範例是新增一趟，原本那趟不變', async () => {
        const { list, store, w, id } = start()
        await w.find('[data-setting="example"]').trigger('click')
        expect(list.trips).toHaveLength(2)
        expect(list.activeTripId).not.toBe(id)
        expect(store.title).not.toBe('我的台南')
        expect(list.trips[1].title).toBe(store.title)
        expect(list.isPristineExample(list.activeTripId)).toBe(true)
        store.loadData(id)
        expect(store.title).toBe('我的台南')
    })

    it('清空前留一份在回收桶，還原後內容都在', async () => {
        const { list, store, w } = start()
        const days = store.days.length
        await w.find('[data-setting="reset"]').trigger('click')
        expect(store.days).toHaveLength(0)
        expect(list.trash).toHaveLength(1)
        const copy = list.trash[0]
        expect(copy.title).toBe('我的台南（清空前）')
        await restoreTrip(copy.id)
        store.loadData(copy.id)
        expect(store.title).toBe('我的台南')
        expect(store.days).toHaveLength(days)
    })

    it('留不下來就不清空', async () => {
        const { list, store, w } = start()
        const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string) {
            if (k.startsWith('easy_trip_data_v7:')) throw new Error('QuotaExceededError')
        })
        await w.find('[data-setting="reset"]').trigger('click')
        set.mockRestore()
        expect(store.days.length).toBeGreaterThan(0)
        expect(list.trash).toEqual([])
        expect(said[said.length - 1]).toContain('沒有清空')
    })
})
