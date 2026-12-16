import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import BookingsModal from '../BookingsModal.vue'
import { useTripStore } from '../../stores/trip'

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 29, 10, 0))
})

const setup = (props: Record<string, unknown> = {}) => {
    const store = useTripStore()
    store.initBlankTrip('t1', '測試')
    store.startDate = '2027-01-04'
    store.days = [
        { dateStr: '1/4', events: [{ id: 'h', title: '飯店', location: '', category: 'stay', time: '15:00', cost: 0, booking: { status: 'booked', code: 'HKT-1', freeCancelUntil: '2027-01-01' } }] },
        { dateStr: '1/5', events: [
            { id: 'r', title: '拉麵', location: '', category: 'food', time: '12:00', cost: 0 },
            { id: 'm', title: '牛腸鍋', location: '', category: 'food', time: '19:00', cost: 0, booking: { status: 'todo', deadline: '2026-12-28' } },
        ] },
    ] as any
    const w = mount(BookingsModal, { props: { isOpen: false, ...props }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
    return { store, w }
}

describe('預訂總表', () => {
    it('列出標了預訂的站、摘要與篩選，點一筆跳過去', async () => {
        const { w } = setup()
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="bookings-summary"]').text()).toBe('已訂 1・待訂 1・1 筆快到取消期限')
        expect(w.find('[data-test="booking-h"]').text()).toContain('1/1 前可免費取消')
        expect(w.find('[data-test="booking-m"]').text()).toContain('待訂・12/28 前')
        expect(w.find('[data-test="booking-r"]').exists()).toBe(false)
        await w.find('[data-test="bookings-filter-todo"]').trigger('click')
        expect(w.find('[data-test="booking-h"]').exists()).toBe(false)
        await w.find('[data-test="booking-m"] button').trigger('click')
        expect(w.emitted('go')![0]).toEqual([1, 'm'])
    })

    it('從今天頁帶「待訂」篩選打開', async () => {
        const { w } = setup({ initialFilter: 'todo' })
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="bookings-filter-todo"]').attributes('aria-checked')).toBe('true')
        expect(w.find('[data-test="booking-h"]').exists()).toBe(false)
    })

    it('沒有預訂時說明怎麼加', async () => {
        const { store, w } = setup()
        store.days = []
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="bookings-empty"]').exists()).toBe(true)
    })
})
