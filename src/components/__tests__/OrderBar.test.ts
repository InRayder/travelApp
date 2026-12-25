import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OrderBar from '../order/OrderBar.vue'
import OrderModal from '../order/OrderModal.vue'
import TripCheckModal from '../TripCheckModal.vue'
import { orderBox } from '../../composables/useRouteOrder'
import { useTripStore } from '../../stores/trip'
import { actual } from '../../services/actual'

const global = { stubs: { 'font-awesome-icon': true, transition: false } }
const ev = (id: string, time: string, endTime: string, lng: number) => ({ id, title: id, location: '', category: 'fun', time, endTime, cost: 0, lat: 33.5, lng })

function setup() {
    const store = useTripStore()
    store.initBlankTrip('t1', '測試')
    store.startDate = '2099-01-04'
    store.days = [{ dateStr: '1/4', events: [ev('a', '09:00', '10:00', 130), ev('b', '10:40', '11:40', 130.06), ev('c', '12:20', '13:20', 130.01), ev('d', '14:00', '15:00', 130.07)] }] as any
    return { store, bar: mount(OrderBar, { props: { dayIndex: 0 }, global }), modal: mount(OrderModal, { global }) }
}
const order = (store: ReturnType<typeof useTripStore>) => store.days[0].events.map(e => e.id).join('')

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); orderBox.day = -1 })

describe('排順路畫面', () => {
    it('先看再套用，可以復原；之後改過就不給復原', async () => {
        const { store, bar, modal } = setup()
        await bar.find('[data-test="order-open"]').trigger('click')
        expect(order(store)).toBe('abcd')
        await modal.find('[data-test="order-apply"]').trigger('click')
        expect(order(store)).toBe('acbd')
        expect(modal.find('[data-test="order-modal"]').exists()).toBe(false)
        await bar.find('[data-test="order-undo"]').trigger('click')
        expect(order(store)).toBe('abcd')
        await bar.find('[data-test="order-open"]').trigger('click')
        await modal.find('[data-test="order-apply"]').trigger('click')
        store.updateEvent(0, 'a', { title: '改名' })
        await bar.vm.$nextTick()
        expect(bar.find('[data-test="order-undo"]').exists()).toBe(false)
    })
    it('還沒到的那天有示範的「到了」紀錄（範例行程），照樣建議', () => {
        Object.assign(actual, { tripId: 't1', stops: Object.fromEntries([...'abcd'].map(id => [id, { s: 'visited', a: '09:00', at: '' }])) })
        expect(setup().bar.find('[data-test="order-bar"]').exists()).toBe(true)
        Object.assign(actual, { tripId: '', stops: {} })
    })
    it('收起來後行程頁不再出現，體檢裡還看得到', async () => {
        const { bar } = setup()
        await bar.find('[data-test="order-hide"]').trigger('click')
        expect(bar.find('[data-test="order-bar"]').exists()).toBe(false)
        const check = mount(TripCheckModal, { props: { isOpen: true }, global })
        await check.find('[data-test="check-order-0"]').trigger('click')
        expect(orderBox.day).toBe(0)
        expect(check.emitted('go')![0]).toEqual([0])
    })
})
