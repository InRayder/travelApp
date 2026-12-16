import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const planDay = vi.fn()
vi.mock('../../services/tripPlanner', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/tripPlanner')>()
    return { ...actual, planDay: (...a: unknown[]) => planDay(...a) }
})

import DayAiModal from '../DayAiModal.vue'
import { AiError } from '../../services/geminiClient'
import { aiAccess } from '../../services/aiProxy'
import { useTripStore } from '../../stores/trip'

const ev = (title: string, time: string) => ({ id: title, title, time, location: title, category: 'fun', cost: 0, currency: 'JPY', notes: '' })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    planDay.mockReset()
    Object.assign(aiAccess, { available: true, hasAccess: true })
})

const setup = () => {
    const store = useTripStore()
    store.initBlankTrip('t1', '福岡行')
    store.startDate = '2027-01-04'
    store.setDestination({ id: 'jp', country: '日本', city: '福岡', language: 'ja-JP', languageName: '日語' })
    store.days = [
        { dateStr: '', events: [ev('柳川遊船', '10:00') as any] },
        { dateStr: '', events: [] },
        { dateStr: '', events: [] },
    ]
    return store
}
const mountDay = async (dayIndex = 1) => {
    const w = mount(DayAiModal, { props: { isOpen: false, dayIndex }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
    await w.setProps({ isOpen: true })
    return w
}

describe('空白的天：AI 排這一天', () => {
    it('一個畫面就排好：照行程預填、帶指示、只用 1 次 AI，加進這一天', async () => {
        const store = setup()
        planDay.mockResolvedValue({ events: [ev('太宰府', '10:00'), ev('屋台', '19:00')], adjusted: 1 })
        const w = await mountDay()
        await w.find('[data-test="day-ai-pace-relaxed"]').trigger('click')
        await w.find('[data-test="day-ai-wish"]').setValue('下午留給購物')
        await w.find('[data-test="day-ai-go"]').trigger('click')
        await flushPromises()
        expect(planDay).toHaveBeenCalledTimes(1)
        const [a, outline, i, ctx] = planDay.mock.calls[0]
        expect(i).toBe(1)
        expect(a.pace).toBe('relaxed')
        expect(a.place).toContain('福岡')
        expect(a.kept).toEqual([{ day: 0, spots: ['柳川遊船'] }])
        expect(outline.days[0].spots).toEqual(['柳川遊船'])
        expect(ctx.wish).toBe('下午留給購物')
        expect(ctx.skipStay).toBe(true)
        expect(w.find('[data-test="day-ai-result"]').text()).toContain('自動調整 1 站')
        await w.find('[data-test="day-ai-apply"]').trigger('click')
        expect(store.days[1].events.map(e => e.title)).toEqual(['太宰府', '屋台'])
        expect(store.days[0].events.map(e => e.title)).toEqual(['柳川遊船'])
        expect(w.emitted('close')).toBeTruthy()
    })

    it('換一個會避開剛剛排過的', async () => {
        setup()
        planDay.mockResolvedValueOnce({ events: [ev('太宰府', '10:00')] })
        planDay.mockResolvedValueOnce({ events: [ev('門司港', '10:00')] })
        const w = await mountDay()
        await w.find('[data-test="day-ai-go"]').trigger('click')
        await flushPromises()
        await w.find('[data-test="day-ai-reroll"]').trigger('click')
        await flushPromises()
        expect(planDay.mock.calls[1][3].avoid).toEqual(['太宰府'])
        expect(w.find('[data-test="day-ai-result"]').text()).toContain('門司港')
    })

    it('逾時自動拆兩段重排一次', async () => {
        setup()
        planDay.mockRejectedValueOnce(new AiError('timeout', '逾時'))
        planDay.mockResolvedValueOnce({ events: [ev('屋台', '19:00')] })
        const w = await mountDay()
        await w.find('[data-test="day-ai-go"]').trigger('click')
        await flushPromises()
        expect(planDay.mock.calls[1][3].split).toBe(true)
        expect(w.find('[data-test="day-ai-result"]').text()).toContain('屋台')
    })

    it('還有別的空白天就提供完整規劃', async () => {
        setup()
        const w = await mountDay()
        expect(w.find('[data-test="day-ai-more"]').text()).toContain('還有 1 天空白')
        await w.find('[data-test="day-ai-more"]').trigger('click')
        expect(w.emitted('more')).toBeTruthy()
    })
})
