import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const findLastTrain = vi.fn()
vi.mock('../../services/lastTrainAi', () => ({ findLastTrain: (...a: unknown[]) => findLastTrain(...a) }))

import LastTrainCard from '../today/LastTrainCard.vue'
import { useTripStore } from '../../stores/trip'

const stay = { title: 'Hotel Hakata', location: '博多駅東', category: 'stay', time: '15:00', cost: 0 } as never

function setup() {
    const store = useTripStore()
    store.initBlankTrip('t1', '九州')
    store.days = [{ dateStr: '1/4', events: [{ title: '中洲屋台', location: '中洲', category: 'food', time: '20:00', cost: 0 }] }] as never
    const w = mount(LastTrainCard, {
        props: { dayIndex: 0, stay, isoDate: '2027-01-04', place: '福岡・日本', canEdit: true, aiAvailable: true },
        global: { stubs: { 'font-awesome-icon': true } },
    })
    return { store, w }
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    findLastTrain.mockReset()
})

describe('回住宿的末班車', () => {
    it('AI 查到先讓人確認，存起來後寫進這天', async () => {
        const { store, w } = setup()
        expect(w.find('[data-test="last-train-empty"]').text()).toContain('從「中洲屋台」回「Hotel Hakata」')
        findLastTrain.mockResolvedValue({ time: '23:41', line: '地下鐵空港線', from: '中洲川端站', note: '平日', source: 'https://subway.city.fukuoka.lg.jp/eki/nakasu/' })
        await w.find('[data-test="last-train-ai"]').trigger('click')
        await flushPromises()
        expect(findLastTrain.mock.calls[0][0]).toMatchObject({ from: '中洲屋台，中洲', to: 'Hotel Hakata，博多駅東', date: '2027-01-04' })
        expect((w.find('[data-test="last-train-input-time"]').element as HTMLInputElement).value).toBe('23:41')
        expect(store.days[0].lastTrain).toBeUndefined()
        // 存之前就有查證連結：AI 的來源、Google 地圖、Google 搜尋
        const links = w.findAll('[data-test="last-train-link"]')
        expect(links.map(l => l.text())).toEqual(['時刻表來源（subway.city.fukuoka.lg.jp）', 'Google 地圖路線', 'Google 搜尋時刻表'])
        expect(links[0].attributes('href')).toBe('https://subway.city.fukuoka.lg.jp/eki/nakasu/')
        expect(links[1].attributes('href')).toContain('travelmode=transit')
        await w.find('[data-test="last-train-save"]').trigger('click')
        expect(store.days[0].lastTrain).toEqual({ time: '23:41', line: '地下鐵空港線', from: '中洲川端站', note: '平日', source: 'https://subway.city.fukuoka.lg.jp/eki/nakasu/' })
        expect(w.findAll('[data-test="last-train-link"]')).toHaveLength(3)
        expect(w.find('[data-test="last-train-time"]').text()).toBe('23:41')
        await w.find('[data-test="last-train-clear"]').trigger('click')
        expect(store.days[0].lastTrain).toBeUndefined()
    })

    it('查不到就說明，可以自己填', async () => {
        const { store, w } = setup()
        findLastTrain.mockResolvedValue(null)
        await w.find('[data-test="last-train-ai"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="last-train-message"]').text()).toContain('查不到')
        await w.find('[data-test="last-train-manual"]').trigger('click')
        expect(w.find('[data-test="last-train-save"]').attributes('disabled')).toBeDefined()
        await w.find('[data-test="last-train-input-time"]').setValue('00:12')
        await w.find('[data-test="last-train-save"]').trigger('click')
        expect(store.days[0].lastTrain).toEqual({ time: '00:12' })
    })

    it('沒開 AI 時只有「自己填」', () => {
        const store = useTripStore()
        store.initBlankTrip('t1', '九州')
        const w = mount(LastTrainCard, {
            props: { dayIndex: 0, stay, isoDate: '2027-01-04', canEdit: true, aiAvailable: false },
            global: { stubs: { 'font-awesome-icon': true } },
        })
        expect(w.find('[data-test="last-train-ai"]').exists()).toBe(false)
        expect(w.find('[data-test="last-train-manual"]').exists()).toBe(true)
    })
})
