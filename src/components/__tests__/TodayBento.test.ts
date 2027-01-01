import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const push = vi.fn()
vi.mock('vue-router', async orig => ({ ...(await orig<object>()), useRouter: () => ({ push }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
vi.mock('../../services/journal', async orig => ({ ...(await orig<object>()), hasJournal: async () => false, seenMaterials: () => new Set() }))

import TodayBento from '../today/TodayBento.vue'
import SettingsPrefsTab from '../settings/SettingsPrefsTab.vue'
import { useTripStore } from '../../stores/trip'
import { ideaPool } from '../../services/ideaPool'
import { aiSnap } from '../../composables/useAiSnap'
import { liveNowNext, type ActualStops } from '../../utils/actual'
import { getOpenPage } from '../../utils/openPage'
import type { Day, Event } from '../../stores/types'

const stay = { title: 'Hotel Hakata', location: '博多駅東', category: 'stay', time: '15:00', cost: 0, stayInfo: { checkIn: '15:00', notes: '訂房代號 A1' } } as unknown as Event
const events = [
    { id: 'e1', title: '小倉城', category: 'fun', time: '09:30', cost: 0 },
    { id: 'e2', title: '唐戶市場', location: '下關', category: 'food', time: '13:00', cost: 0, transports: [{ type: 'public', line: '關門渡輪', platform: '1', direction: '唐戶', dep: '12:40', duration: 5 }] },
] as unknown as Event[]

function setup(o: { ai?: boolean; stay?: Event | null; min?: number; day?: Partial<Day>; planned?: number; stops?: ActualStops; checkIn?: boolean; now?: Date } = {}) {
    const store = useTripStore()
    store.initBlankTrip('t1', '九州')
    const day = { dateStr: '1/4', events, ...o.day } as Day
    store.days = [day]
    if (o.ai) store.settings.aiSettings = { apiKey: 'k', model: 'm' } as never
    const w = mount(TodayBento, {
        props: { dayIndex: 0, day: store.days[0], isoDate: '2027-01-04', now: o.now ?? new Date(2027, 0, 4, 12, 28), nowNext: liveNowNext(events, o.min ?? 748, o.stops ?? {}), stops: o.stops ?? {}, canCheckIn: !!o.checkIn, demo: false, near: false, weather: null, stay: o.stay === undefined ? stay : o.stay, tomorrowFirst: null, place: '福岡', spend: { count: 2, total: 5700 }, planned: o.planned ?? 0, money: (n: number) => `¥${n}` },
        global: { stubs: { 'font-awesome-icon': true, ExpenseModal: true, transition: false } },
    })
    return { store, w }
}
const at = (q: string) => `[data-test="${q}"]`

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    push.mockReset()
    Object.assign(ideaPool, { tripId: '', cloud: false, myId: 'me', votes: {}, comments: [], names: {}, round: {} })
    aiSnap.open = false
})

describe('今天的便當格', () => {
    it('大格寫下一站、怎麼搭、幾分鐘後出門，「怎麼去」看完整交通', async () => {
        const { w } = setup()
        const hero = w.find(at('today-next')).text()
        expect(hero).toContain('下一站 13:00')
        expect(hero).toContain('唐戶市場')
        expect(hero).toContain('關門渡輪，1 號月台')
        expect(hero).toContain('12 分鐘後出門')
        await w.find(at('today-how')).trigger('click')
        expect(w.find(at('today-transports')).text()).toContain('往 唐戶・1 號月台')
        await w.find(at('today-sheet-close')).trigger('click')
        expect(w.find(at('today-transports')).exists()).toBe(false)
    })

    it('大格的圖跟著下一站換', () => {
        expect(setup().w.find(at('today-next')).attributes('data-scene')).toBe('food')
        expect(setup({ min: 540 }).w.find(at('today-next')).attributes('data-scene')).toBe('castle')
    })

    it('按「到了」記下現在的時間，跳出來講差多少，可以復原', async () => {
        vi.useFakeTimers()
        try {
            const { w } = setup({ checkIn: true, now: new Date(2027, 0, 4, 13, 6), min: 786 })
            expect(w.find(at('today-leave')).text()).toBe('比計畫晚 6 分了')
            await w.find(at('today-arrive')).trigger('click')
            expect(w.emitted('arrive')![0].slice(1)).toEqual(['13:06'])
            const stops: ActualStops = { e2: { s: 'visited', a: '13:06', p: '13:00', by: 'checkin', d: '2027-01-04', t: '唐戶市場', at: '1' } }
            await w.setProps({ stops, nowNext: liveNowNext(events, 786, stops) })
            await vi.advanceTimersByTimeAsync(1000)
            const text = w.find(at('sheet-arrived')).text()
            expect(text).toContain('到唐戶市場了')
            expect(text).toContain('比計畫晚 6 分')
            expect(w.find(at('arrived-gains')).text()).toContain('地名、到站時間、車票')
            await w.find(at('arrived-undo')).trigger('click')
            expect(w.emitted('undo')).toHaveLength(1)
            expect(w.find(at('arrived-gains')).exists()).toBe(false)
        } finally { vi.useRealTimers() }
    })

    it('回國後看舊的日子沒有「到了」', () => {
        expect(setup({ min: 786 }).w.find(at('today-arrive')).exists()).toBe(false)
    })

    it('走完了就改成看整天行程；沒有住宿也沒有末班車時不出現那兩格', () => {
        const { w } = setup({ min: 1300, stay: null })
        expect(w.find(at('today-next')).text()).toContain('今天的行程都走完了')
        expect(w.find(at('today-navigate')).exists()).toBe(false)
        expect(w.find(at('today-train')).exists()).toBe(false)
        expect(w.find(at('today-stay')).exists()).toBe(false)
    })

    it('末班車沒查寫「還沒查」，查好了燈轉綠；今晚住點開有備註', async () => {
        expect(setup().w.find(at('today-train')).text()).toContain('還沒查')
        const { w } = setup({ day: { lastTrain: { time: '23:41', line: '空港線' } } })
        const train = w.find(at('today-train'))
        expect(train.text()).toContain('23:41')
        expect(train.classes()).toContain('td-on')
        await w.find(at('today-stay')).trigger('click')
        expect(w.text()).toContain('訂房代號 A1')
    })

    it('花費超過預估會寫多多少；只能看的旅伴點了去看記帳，不會打開新增', async () => {
        const { store, w } = setup({ planned: 5000 })
        expect(w.find(at('today-spend')).text()).toContain('比預估多 ¥700')
        vi.spyOn(store, 'canEditExpenses', 'get').mockReturnValue(false)
        await w.find(at('today-spend')).trigger('click')
        expect(push).toHaveBeenCalledWith('/accounting')
    })

    it('AI 拍拍要能用 AI 才出現，下一站吃飯時拍菜單', async () => {
        expect(setup().w.find(at('today-snap')).exists()).toBe(false)
        const { w } = setup({ ai: true })
        await w.find(at('today-snap')).trigger('click')
        expect(aiSnap).toMatchObject({ open: true, mode: 'menu' })
    })

    it('旅伴想去：點一下投票、不會換成別的；再點是打開來改，不會直接取消', async () => {
        ideaPool.tripId = 't1'
        ideaPool.votes = { mei: { g1: 'love', g2: 'love' }, kai: { g3: 'love' } }
        ideaPool.round = { closed: ['g2'] }
        const { store, w } = setup()
        store.attractionGuides = { 柳川: { id: 'g1', status: 'want_to_go' }, 糸島: { id: 'g2', status: 'planned' }, 唐戶市場: { id: 'g3', status: 'want_to_go' } } as never
        await flushPromises()
        const tile = () => w.find(at('today-vote'))
        expect(tile().text()).toContain('柳川')
        expect(tile().text()).toContain('1 人想去')
        await tile().trigger('click')
        expect(ideaPool.votes.me).toEqual({ g1: 'love' })
        expect(tile().classes()).toContain('td-n2')
        await tile().trigger('click')
        expect(ideaPool.votes.me).toEqual({ g1: 'love' })
        expect(w.find(at('guide-votes')).exists()).toBe(true)
    })
})

describe('旅途中打開 App 先看哪一頁', () => {
    it('預設先看今天；選了行程就記在這台裝置，不動行程設定', async () => {
        const store = useTripStore()
        store.initBlankTrip('t1', '九州')
        const before = JSON.stringify(store.settings)
        expect(getOpenPage()).toBe('today')
        const w = mount(SettingsPrefsTab, { global: { stubs: { 'font-awesome-icon': true } } })
        expect(w.find(at('open-page-today')).attributes('aria-checked')).toBe('true')
        await w.find(at('open-page-plan')).trigger('click')
        expect(getOpenPage()).toBe('plan')
        expect(w.find(at('open-page-plan')).attributes('aria-checked')).toBe('true')
        expect(JSON.stringify(store.settings)).toBe(before)
    })
})
