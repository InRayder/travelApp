import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { aiSnap } from '../../composables/useAiSnap'
import { phone } from '../../composables/usePhone'
import { actual } from '../../services/actual'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import PhoneItinerary from '../phone/PhoneItinerary.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), RouterLink: { template: '<a><slot /></a>' } }))
enableAutoUnmount(afterEach)

const ev = (id: string, time: string, x: Partial<Event> = {}): Event => ({ id, title: id, location: '博多', category: 'fun', time, cost: 0, ...x })
const legs = [{ type: 'public' as const, line: '機場線', direction: '姪濱', dep: '11:40', arr: '11:46', platform: '1', passId: 'p1' }, { type: 'walk' as const, dep: '11:46', arr: '11:55' }]

function show(now = new Date(2027, 0, 4, 12, 0)) {
    vi.setSystemTime(now)
    const store = useTripStore()
    store.id = 't1'
    store.startDate = '2027-01-04'
    store.days = [
        { dateStr: '1/4 (Mon)', events: [ev('飯店', '12:00', { category: 'stay', transports: legs as Event['transports'] }), ev('一蘭', '13:00', { category: 'food', link: 'https://tabelog.com/x' })] },
        { dateStr: '1/5 (Tue)', events: [] },
    ]
    store.passes = [{ id: 'p1', name: '福岡市地鐵一日券' }] as typeof store.passes
    store.settings.aiSettings = { apiKey: 'k' } as typeof store.settings.aiSettings
    Object.assign(actual, { tripId: 't1', uid: '', stops: {}, localOnly: false })
    const cost = { day: '¥0', total: '¥0', dayTwd: '', totalTwd: '' }
    const w = mount(PhoneItinerary, {
        props: { days: store.days, currentDayIndex: 0, selectedIndex: 0, conflictIds: [], backups: [], cost, checkoutHotel: null, checkCount: 2 },
        global: { stubs: { 'font-awesome-icon': true, TripMap: true, TripSwitcherModal: true, EmptyDayScene: true, Teleport: true } },
    })
    return { w, store, el: (n: string) => w.find(`[data-test="${n}"]`) }
}
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); localStorage.clear(); setActivePinia(createPinia()); aiSnap.open = false; phone.sheet = ''; phone.toast = null })
afterEach(() => vi.useRealTimers())

describe('手機行程頁', () => {
    it('交通點一下原地展開每一段，票券直接在旁邊', async () => {
        const { w, el } = show()
        expect(el('leg').text()).toContain('機場線 等 2 段・15 分')
        expect(el('pass-button').text()).toBe('一日券')
        await el('leg').trigger('click')
        const text = w.find('[data-test="leg-lines"]').text()
        for (const s of ['往 姪濱', '11:40→11:46', '1 號月台', '步行', '9 分']) expect(text).toContain(s)
    })

    it('旅途中自動打開下一站；餐廳有 Tabelog 和拍菜單，別的站沒有', async () => {
        const { w, el } = show()
        expect(el('stop-open').exists()).toBe(true)
        await w.findAll('[data-test="stop-top"]')[1].trigger('click')
        expect(el('stop-link').attributes('href')).toBe('https://tabelog.com/x')
        expect(el('stop-link').text()).toBe('Tabelog')
        await el('stop-menu').trigger('click')
        expect(aiSnap).toMatchObject({ open: true, mode: 'menu' })
        await w.findAll('[data-test="stop-top"]')[0].trigger('click')
        expect(el('stop-menu').exists()).toBe(false)
    })

    it('按「到了」會記下來，可以復原；還沒出發按不到', async () => {
        const { el } = show()
        await el('stop-arrive').trigger('click')
        await flushPromises()
        expect(phone.toast?.text).toContain('到飯店了，12:00')
        expect(el('stop-top').text()).toContain('12:00 到')
        phone.toast!.undo!()
        await flushPromises()
        expect(el('stop-top').text()).not.toContain('到')
    })

    it('出發前沒有「到了」；日期列換天；⋯ 裡有預訂、體檢', async () => {
        const { w, el } = show(new Date(2026, 11, 20))
        await el('stop-top').trigger('click')
        expect(el('stop-how').exists()).toBe(true)
        expect(el('stop-arrive').exists()).toBe(false)
        expect(el('day-1').text()).toContain('1/5')
        expect(el('day-1').text()).toContain('週二')
        await el('day-1').trigger('click', { detail: 0 })
        expect(w.emitted('select-day')).toEqual([[1]])
        await el('day-more').trigger('click')
        await el('open-trip-check').trigger('click')
        expect(w.emitted('check')).toHaveLength(1)
    })

    it('左邊的圖示是地點類型；看不出來的景點不放鳥居', async () => {
        const { w, store } = show(new Date(2026, 11, 20))
        await w.setProps({ days: [{ dateStr: '1/4 (Mon)', events: [ev('櫛田神社', '09:00'), ev('自由活動', '10:00')] }, store.days[1]] })
        const icons = w.findAll('[data-test="stop-icon"]')
        expect(icons.map(i => i.attributes('data-kind'))).toEqual(['shrine', undefined])
        expect(icons[1].html()).toContain('location-dot')
    })

    it('從別的地方跳過來，打開那一站', async () => {
        const { w } = show(new Date(2026, 11, 20))
        await w.setProps({ focus: { id: '一蘭', n: 1 } })
        await flushPromises()
        expect(w.find('[data-stop="一蘭"] [data-test="stop-open"]').exists()).toBe(true)
    })

    it('沒有站的那天可以新增', async () => {
        const { w } = show()
        await w.setProps({ currentDayIndex: 1 })
        await w.findAll('button').find(b => b.text().includes('新增第一個行程'))!.trigger('click')
        expect(w.emitted('add')).toHaveLength(1)
    })
})
