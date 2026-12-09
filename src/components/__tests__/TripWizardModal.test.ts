import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const planOutline = vi.fn()
const planDay = vi.fn()
vi.mock('../../services/tripPlanner', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/tripPlanner')>()
    return { ...actual, planOutline: (...a: unknown[]) => planOutline(...a), planDay: (...a: unknown[]) => planDay(...a) }
})
vi.mock('../../services/cloudSync', () => ({ uploadLocalTrip: vi.fn(async () => 'cloud-id') }))

import TripWizardModal from '../TripWizardModal.vue'
import { aiAccess } from '../../services/aiProxy'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'

const ev = (title: string, time: string) => ({ id: title, title, time, location: title, category: 'fun', cost: 0, currency: 'JPY', notes: '' })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    planOutline.mockReset()
    planDay.mockReset()
    Object.assign(aiAccess, { available: true, hasAccess: true })
})

const mountWizard = async () => {
    const w = mount(TripWizardModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
    await w.setProps({ isOpen: true })
    return w
}

describe('AI 開新行程精靈', () => {
    it('問完 4 題排出草稿，採用的天才寫進新行程', async () => {
        planOutline.mockResolvedValue({
            title: '福岡 2 天', summary: '博多出發',
            days: [{ theme: '博多', area: '博多', spots: [] }, { theme: '太宰府', area: '太宰府', spots: [] }],
            guides: [{ title: '太宰府天滿宮', desc: 'x', tags: [], highlights: [], tips: '', location: '太宰府', icon: 'fa-solid fa-torii-gate' }],
        })
        planDay.mockImplementation(async (_a: unknown, _o: unknown, i: number) => ({ events: i === 0 ? [ev('屋台', '19:00')] : [ev('天滿宮', '10:00')] }))

        const w = await mountWizard()
        await w.find('[data-test="wizard-city"]').setValue('福岡')
        await w.find('[data-test="wizard-start"]').setValue('2027-01-04')
        await w.find('[aria-label="少一天"]').trigger('click')
        await w.find('[aria-label="少一天"]').trigger('click')
        await w.find('[aria-label="少一天"]').trigger('click')
        expect(w.find('[data-test="wizard-days"]').text()).toBe('2 天')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-companion-couple"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-pace-relaxed"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()

        const answers = planOutline.mock.calls[0][0]
        expect(answers).toMatchObject({ days: 2, companion: 'couple', travelerCount: 2, pace: 'relaxed', currency: 'JPY', startDate: '2027-01-04' })
        expect(answers.place).toContain('福岡')
        expect(planDay).toHaveBeenCalledTimes(2)

        // 只採用第 2 天
        await w.find('[data-test="wizard-adopt-1"]').trigger('click')
        // 第 1 天換一個：會帶上已經看過的景點
        planDay.mockResolvedValueOnce({ events: [ev('中洲', '18:00')] })
        await w.find('[data-test="wizard-reroll-0"]').trigger('click')
        await flushPromises()
        expect(planDay.mock.calls[2][3].avoid).toContain('屋台')
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('中洲')

        // 第 1 天沒採用：先提醒，確認後才建立
        expect(w.find('[data-test="wizard-unadopted-hint"]').text()).toContain('Day 1')
        await w.find('[data-test="wizard-create"]').trigger('click')
        await flushPromises()
        expect(w.emitted('created')).toBeFalsy()
        await w.findAll('button').find(b => b.text() === '照樣建立')!.trigger('click')
        await flushPromises()

        const store = useTripStore()
        expect(useTripListStore().activeTripId).toBe(store.id)
        expect(store.title).toBe('福岡 2 天')
        expect(store.startDate).toBe('2027-01-04')
        expect(store.days.map(d => d.events.map(e => e.title))).toEqual([[], ['天滿宮']])
        expect(store.attractionGuides['太宰府天滿宮'].status).toBe('want_to_go')
        expect(store.travelers).toHaveLength(2)
        expect(store.settings.destination?.id).toBe('jp')
        expect(w.emitted('created')).toBeTruthy()
    })

    it('還沒開通 AI 時提示去設定，不能開始排', async () => {
        Object.assign(aiAccess, { available: false, hasAccess: false })
        const w = await mountWizard()
        expect(w.find('[data-test="wizard-no-ai"]').exists()).toBe(true)
        for (let i = 0; i < 3; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        expect(w.find('[data-test="wizard-start-plan"]').attributes('disabled')).toBeDefined()
    })
})
