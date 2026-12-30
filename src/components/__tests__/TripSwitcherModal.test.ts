import { describe, it, expect, beforeEach, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }), useRoute: () => ({ query: {} }) }))
vi.mock('../../services/cloudSync', async orig => ({ ...await orig<any>(), uploadLocalTrip: vi.fn(), getCloudUser: () => null, flushPending: vi.fn() }))

import TripSwitcherModal from '../TripSwitcherModal.vue'
import ArchiveModal from '../ArchiveModal.vue'
import { archiveDialog } from '../../services/archive'
import { copyDialog } from '../../services/copyTrip'
import { useTripListStore } from '../../stores/tripList'

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    push.mockClear()
    archiveDialog.tripId = ''
})

describe('TripSwitcherModal 新增行程', () => {
    it('按「新增行程」關掉清單，打開規劃頁', async () => {
        const wrapper = mount(TripSwitcherModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await wrapper.setProps({ isOpen: true })
        await wrapper.find('[data-test="new-trip"]').trigger('click')
        expect(push).toHaveBeenCalledWith('/plan')
        expect(wrapper.emitted('close')).toBeTruthy()
    })
    it('按「複製行程」關掉清單，打開複製視窗', async () => {
        const wrapper = mount(TripSwitcherModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await wrapper.setProps({ isOpen: true })
        await wrapper.find('[data-test="copy-trip-open"]').trigger('click')
        expect(copyDialog.open).toBe(true)
        expect(wrapper.emitted('close')).toBeTruthy()
    })
})

describe('TripSwitcherModal 回收桶', () => {
    it('刪除後進回收桶，內容還在；還原後回到清單；永久刪除才清掉', async () => {
        const list = useTripListStore()
        const base = { ownerId: 'local', collaborators: [], createdAt: '', updatedAt: '' }
        list.trips = [{ ...base, id: 'now', title: '現在的' }, { ...base, id: 'old', title: '去年的' }]
        list.activeTripId = 'now'
        const key = 'easy_trip_data_v7:old'
        localStorage.setItem(key, JSON.stringify({ title: '去年的', startDate: '2020-01-01', days: [{ events: [] }] }))
        const w = mount(TripSwitcherModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="trash-group"]').exists()).toBe(false)
        const confirm = async (text: string) => {
            await w.findAll('button').filter(b => b.text() === text).pop()!.trigger('click')
            await flushPromises()
        }
        const remove = async () => { await w.findAll('[aria-label="刪除行程"]')[1].trigger('click'); expect(w.text()).toContain('30 天內可以還原'); await confirm('刪除') }

        await remove()
        expect(list.trips.map(t => t.id)).toEqual(['now'])
        expect(localStorage.getItem(key)).toBeTruthy()
        await w.find('[data-test="trash-group"]').trigger('click')
        expect(w.find('[data-test="trash-old"]').text()).toContain('30 天後永久刪除')
        await w.find('[data-test="trash-restore-old"]').trigger('click')
        await flushPromises()
        expect(list.trips.map(t => t.id)).toEqual(['now', 'old'])
        expect(list.trash).toEqual([])

        await remove()
        await w.find('[data-test="trash-purge-old"]').trigger('click')
        await confirm('永久刪除')
        expect(localStorage.getItem(key)).toBeNull()
        expect(list.trash).toEqual([])
    })
})

describe('TripSwitcherModal 封存', () => {
    const open = async (over: Record<string, unknown> = {}) => {
        const list = useTripListStore()
        const base = { ownerId: 'local', collaborators: [], createdAt: '', updatedAt: '' }
        list.trips = [
            { ...base, id: 'now', title: '現在的' },
            { ...base, id: 'old', title: '去年的', ...over },
        ]
        list.activeTripId = 'now'
        localStorage.setItem('easy_trip_data_v7:old', JSON.stringify({ startDate: '2020-01-01', days: [{ events: [] }] }))
        const wrapper = mount(TripSwitcherModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await wrapper.setProps({ isOpen: true })
        return wrapper
    }

    it('只有結束的行程有封存按鈕，按了打開封存視窗', async () => {
        const w = await open()
        expect(w.find('[data-test="trip-archive-now"]').exists()).toBe(false)
        await w.find('[data-test="trip-archive-old"]').trigger('click')
        expect(archiveDialog.tripId).toBe('old')
    })

    it('旅伴（不是擁有者）看不到封存按鈕', async () => {
        const w = await open({ cloud: true, role: 'member', canEdit: true })
        expect(w.find('[data-test="trip-archive-old"]').exists()).toBe(false)
    })

    it('封存的收在最下面，點開才看得到', async () => {
        const w = await open({ archivedAt: '2026-01-01T00:00:00Z' })
        expect(w.text()).not.toContain('去年的')
        await w.find('[data-test="archived-group"]').trigger('click')
        expect(w.text()).toContain('去年的')
        expect(w.find('[data-test="trip-archive-old"]').attributes('aria-label')).toBe('解除封存')
    })
})

describe('封存視窗', () => {
    const show = async (settlement: unknown, archivedAt?: string) => {
        const list = useTripListStore()
        list.trips = [{ id: 'old', title: '九州', ownerId: 'local', collaborators: [], createdAt: '', updatedAt: '', archivedAt }]
        localStorage.setItem('easy_trip_data_v7:old', JSON.stringify({
            travelers: ['a', 'b'], travelerNames: { a: '阿明', b: '小美' }, settings: { currency: 'JPY' }, currencies: { JPY: { symbol: '¥', rate: 1 } }, settlement,
            expenses: [{ id: 'e', title: '拉麵', amount: 2000, currency: 'JPY', payer: 'a', splitMethod: 'average', involved: ['a', 'b'] }],
        }))
        archiveDialog.tripId = 'old'
        const w = mount(ArchiveModal, { global: { stubs: { 'font-awesome-icon': true } } })
        return { w, list }
    }

    it('還沒結算時提醒，按了照樣能封存', async () => {
        const { w, list } = await show(null)
        expect(w.find('[data-test="archive-unsettled"]').text()).toContain('1 筆')
        await w.find('[data-test="archive-confirm"]').trigger('click')
        await flushPromises()
        expect(list.trips[0].archivedAt).toBeTruthy()
        expect(w.find('[data-test="archive-modal"]').exists()).toBe(false)
    })

    it('結算過、還沒轉帳的列出來；已經標記的不列', async () => {
        const { w } = await show({ lockedAt: '', currency: 'JPY', transfers: [{ from: 'b', to: 'a', amount: 1000 }, { from: 'a', to: 'b', amount: 5 }], paid: { 1: { at: '' } } })
        const t = w.find('[data-test="archive-unpaid"]').text()
        expect(t).toContain('1 筆')
        expect(t).toContain('小美 → 阿明')
        expect(w.find('[data-test="archive-unsettled"]').exists()).toBe(false)
    })

    it('已封存的改成解除封存', async () => {
        const { w, list } = await show(null, '2026-01-01T00:00:00Z')
        await w.find('[data-test="archive-confirm"]').trigger('click')
        await flushPromises()
        expect(list.trips[0].archivedAt).toBeUndefined()
    })
})
