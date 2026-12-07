import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const uploadLocalTrip = vi.fn(async () => 'cloud-id')
vi.mock('../../services/cloudSync', () => ({
    uploadLocalTrip: (...args: unknown[]) => uploadLocalTrip(...(args as [])),
    deleteTrip: vi.fn()
}))

import TripSwitcherModal from '../TripSwitcherModal.vue'
import { useAuthStore } from '../../stores/auth'
import { useTripListStore } from '../../stores/tripList'

const mountSwitcher = async () => {
    const wrapper = mount(TripSwitcherModal, {
        props: { isOpen: false },
        global: { stubs: { 'font-awesome-icon': true, transition: false } }
    })
    await wrapper.setProps({ isOpen: true })
    return wrapper
}

const createTrip = async (wrapper: Awaited<ReturnType<typeof mountSwitcher>>, title: string, sync?: boolean) => {
    await wrapper.findAll('button').find(b => b.text().includes('新增行程'))!.trigger('click')
    await wrapper.find('input[placeholder="輸入行程名稱"]').setValue(title)
    if (sync !== undefined) await wrapper.find('[data-test="sync-new-trip"]').setValue(sync)
    await wrapper.findAll('button').find(b => b.text() === '建立')!.trigger('click')
    await flushPromises()
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    uploadLocalTrip.mockClear()
})

describe('TripSwitcherModal 新增行程', () => {
    it('未登入時不顯示同步選項，也不上傳', async () => {
        const wrapper = await mountSwitcher()
        await wrapper.findAll('button').find(b => b.text().includes('新增行程'))!.trigger('click')
        expect(wrapper.find('[data-test="sync-new-trip"]').exists()).toBe(false)
        await wrapper.find('input[placeholder="輸入行程名稱"]').setValue('京都')
        await wrapper.findAll('button').find(b => b.text() === '建立')!.trigger('click')
        await flushPromises()
        expect(uploadLocalTrip).not.toHaveBeenCalled()
    })

    it('登入後預設同步到雲端', async () => {
        useAuthStore().user = { uid: 'u1' } as never
        const wrapper = await mountSwitcher()
        await createTrip(wrapper, '大阪')
        expect(uploadLocalTrip).toHaveBeenCalledTimes(1)
    })

    it('取消勾選後只留在這台裝置', async () => {
        useAuthStore().user = { uid: 'u1' } as never
        const wrapper = await mountSwitcher()
        await createTrip(wrapper, '沖繩', false)
        expect(uploadLocalTrip).not.toHaveBeenCalled()
        const list = useTripListStore()
        const trip = list.trips.find(t => t.title === '沖繩')
        expect(trip).toBeTruthy()
        expect(trip!.cloud).toBeFalsy()
    })
})
