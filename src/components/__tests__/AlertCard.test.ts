import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { pointKey, type AlertResult } from '../../services/alerts'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import AlertCard from '../alerts/AlertCard.vue'

const api = vi.hoisted(() => ({ reply: null as unknown }))
vi.mock('../../services/alerts', async load => ({ ...await load<object>(), fetchAlerts: vi.fn(async () => api.reply) }))
enableAutoUnmount(afterEach)

const P = { lat: 33.59, lng: 130.4 }, FUK = { code: 'F', name: '福岡市', office: '400000' }
const ev = (id: string, time: string, x: Partial<Event> = {}): Event => ({ id, title: id, location: '', category: 'fun', time, cost: 0, ...P, ...x })
const alert = (level: number, name: string, code = '06') => ({ code, level, name, seaOnly: false, at: '2027-01-04T05:12:00+09:00' })
const reply = (x: Partial<AlertResult> = {}): AlertResult => ({ places: { [pointKey(P)]: [FUK] }, areas: [{ ...FUK, alerts: [] }], failed: false, at: Date.now(), ...x })

async function show(r: AlertResult, days = [{ dateStr: '1/4', events: [ev('早上', '08:00'), ev('下午', '15:00'), ev('訂好的', '18:00', { booking: { status: 'booked' } })] }, { dateStr: '1/5', events: [ev('明天的', '10:00')] }]) {
    const store = useTripStore()
    store.startDate = '2027-01-04'
    store.days = days
    store.backups = []
    api.reply = r
    const w = mount(AlertCard, { props: { now: new Date(2027, 0, 4, 12, 0), today: 0 }, global: { stubs: { 'font-awesome-icon': true } } })
    await flushPromises()
    return { store, w, el: (n: string) => w.find(`[data-test="${n}"]`) }
}
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

describe('氣象警報', () => {
    it('列出還沒去的和明天的；訂好的不移，可以復原', async () => {
        const { store, w, el } = await show(reply({ areas: [{ ...FUK, alerts: [alert(3, '大雪警報'), alert(2, '打雷注意報', '14')] }] }))
        expect(el('alert-group').text()).toContain('福岡市：大雪警報')
        expect(el('alert-group').text()).toContain('1/4 05:12 發布')
        expect(w.findAll('[data-test="alert-stop"]').map(x => x.text())).toEqual(['今天 15:00下午', '今天 18:00訂好的已訂', '明天 10:00明天的'])
        expect(el('alert-note').text()).toContain('注意報：打雷（福岡市）')
        await el('alert-move').trigger('click')
        expect(store.backups.map(b => b.title)).toEqual(['下午', '明天的'])
        await el('alert-undo').trigger('click')
        expect(store.backups).toEqual([])
        expect(store.days[0].events).toHaveLength(3)
    })
    it('查不到要說查不到，不能說沒有', async () => {
        const { el } = await show(reply({ places: {}, areas: [], failed: true }))
        expect(el('alert-note').text()).toContain('現在查不到氣象警報，不代表沒有')
        expect(el('alert-retry').exists()).toBe(true)
    })
    it('一部分查不到：有查到的照列，也要說', async () => {
        const { el } = await show(reply({ areas: [{ ...FUK, alerts: [alert(5, '大雨特別警報')] }], failed: true }))
        expect(el('alert-group').text()).toContain('避難公告')
        expect(el('alert-note').text()).toContain('可能不是最新的')
    })
    it('今晚住的地方也算，入住是別天也找得到，而且不能移走', async () => {
        const hotel = ev('博多飯店', '15:00', { category: 'stay', stayInfo: { startDate: '2027-01-03', endDate: '2027-01-05' } as Event['stayInfo'] })
        const { el } = await show(reply({ areas: [{ ...FUK, alerts: [alert(3, '暴風警報')] }] }), [{ dateStr: '1/4', events: [] }, { dateStr: '1/5', events: [] }, { dateStr: '1/6', events: [hotel] }])
        expect(el('alert-stop').text()).toContain('今晚住')
        expect(el('alert-move').exists()).toBe(false)
    })
    it('沒有警報、沒有位置的站、不認得的新代碼', async () => {
        const a = await show(reply(), [{ dateStr: '1/4', events: [ev('下午', '15:00'), ev('沒位置', '16:00', { lat: undefined, lng: undefined }), ev('晚餐', '18:00', { lat: undefined, lng: undefined, dish: 'none' })] }])
        expect(a.el('alert-note').text()).toContain('沒有氣象警報')
        expect(a.el('alert-note').text()).toContain('有 1 站沒有準確的地圖位置')
        const b = await show(reply({ areas: [{ ...FUK, alerts: [alert(0, '', '99')] }] }))
        expect(b.el('alert-group').text()).toContain('有新公告，請看原文')
    })
})
