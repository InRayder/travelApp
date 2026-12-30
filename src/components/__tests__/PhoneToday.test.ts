import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { phone } from '../../composables/usePhone'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { liveNowNext, type ActualStops } from '../../utils/actual'
import PhoneToday from '../phone/PhoneToday.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push: vi.fn() }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
enableAutoUnmount(afterEach)
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); phone.sheet = ''; phone.toast = null })

const ev = (id: string, time: string, x: Partial<Event> = {}): Event => ({ id, title: id, location: '博多', category: 'fun', time, cost: 0, ...x })
function show(o: { now?: Date; stops?: ActualStops; last?: boolean; events?: Event[]; canCheckIn?: boolean } = {}) {
    const store = useTripStore(), now = o.now || new Date(2027, 0, 4, 11, 30), events = o.events || [ev('神社', '12:00'), ev('拉麵', '13:00', { category: 'food' })]
    store.startDate = '2027-01-04'
    store.days = [{ dateStr: '1/4 (Mon)', events }, ...(o.last ? [] : [{ dateStr: '1/5 (Tue)', events: [ev('水族館', '09:00')] }])]
    const stops = o.stops || {}
    const w = mount(PhoneToday, {
        props: { dayIndex: 0, day: store.days[0], isoDate: '2027-01-04', now, events, nowNext: liveNowNext(events, now.getHours() * 60 + now.getMinutes(), stops), weather: null, stay: o.last ? null : ev('飯店', '18:00', { category: 'stay' }), tomorrowFirst: store.days[1]?.events[0] || null, stops, canCheckIn: o.canCheckIn ?? true, demo: false, near: false },
        global: { stubs: { 'font-awesome-icon': true, Teleport: true } },
    })
    return { w, el: (n: string) => w.find(`[data-test="${n}"]`) }
}

describe('手機今天頁', () => {
    it('一站一張，停在下一站；按「到了」可以復原', async () => {
        const { w, el } = show()
        expect(w.findAll('article')).toHaveLength(3)
        expect(el('today-next').text()).toContain('下一站・12:00')
        expect(w.find('[aria-current="true"]').attributes('aria-label')).toContain('神社')
        await el('today-next').find('[data-test="today-arrive"]').trigger('click')
        expect(w.emitted('arrive')![0].slice(1)).toEqual(['11:30'])
        phone.toast!.undo!()
        expect(w.emitted('undo')).toHaveLength(1)
    })

    it('插圖放在按鈕那一塊裡面（按鈕多一排，圖跟著往上），下面的地面接的是同一張圖', () => {
        const { w } = show()
        const scenes = w.findAll('[data-test="card-scene"]')
        expect(scenes.length).toBeGreaterThan(1)
        for (const s of scenes) {
            expect(s.element.parentElement!.querySelector('a.big, button')).toBeTruthy()
            expect(s.element.parentElement!.querySelector('.ground')!.innerHTML).toBe(s.element.innerHTML)
        }
    })

    it('滑到一半不換插圖、不開關動畫，停下來才換（不然手機會閃）', async () => {
        vi.useFakeTimers()
        const { w, el } = show({ events: ['10:00', '12:00', '13:00', '14:00', '15:00'].map((t, i) => ev(`站${i}`, t)) })
        await w.vm.$nextTick()
        const deck = el('today-deck').element as HTMLElement
        Array.from(deck.children).forEach((c, i) => Object.defineProperty(c, 'offsetLeft', { value: i * 100 }))
        const look = () => w.findAll('article').map(a => (a.find('[data-test="card-scene"]').exists() ? 'o' : '.') + (a.classes('ap-rest') ? '' : '*')).join(' ')
        const slide = async (x: number) => { deck.scrollLeft = x; await el('today-deck').trigger('scroll') }
        const stop = async () => { await el('today-deck').trigger('scrollend'); vi.advanceTimersByTime(200); await w.vm.$nextTick() }
        await slide(100)
        await stop()
        const before = look()
        expect(before).toBe('o o* o . . .')
        await slide(170)
        expect(look()).toBe(before)
        expect(w.find('[aria-current="true"]').attributes('aria-label')).toContain('站2')
        await slide(250)
        expect(look()).toBe('o o* o o . .')
        await slide(300)
        await stop()
        expect(look()).toBe('. . o o* o .')
        vi.useRealTimers()
    })

    it('記過的站寫幾點到、差多少，點開可以改時間', async () => {
        const { el } = show({ now: new Date(2027, 0, 4, 12, 20), stops: { 神社: { s: 'visited', a: '12:10', p: '12:00', by: 'checkin', at: '' } as ActualStops[string] } })
        expect(el('today-arrived').text()).toContain('12:10 到・晚 10 分')
        await el('today-arrived').trigger('click')
        expect(el('arrived-time').exists()).toBe(true)
    })

    it('回國後的預覽不能按「到了」；怎麼去打開共用面板', async () => {
        const { el } = show({ canCheckIn: false })
        expect(el('today-arrive').exists()).toBe(false)
        await el('today-how').trigger('click')
        expect(phone.sheet).toBe('how')
    })

    it('最後一天上面換成回程班機，最後一張看回顧', () => {
        const { el } = show({ last: true, events: [ev('神社', '10:00'), ev('回台北', '16:10', { category: 'flight' })] })
        expect(el('today-flight').text()).toContain('16:10')
        expect(el('today-train').exists()).toBe(false)
        expect(el('today-end').text()).toContain('看回顧')
    })
})
