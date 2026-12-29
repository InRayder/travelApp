import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import GuidesSplit from '../tablet/GuidesSplit.vue'
import { useTripStore } from '../../stores/trip'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push: vi.fn() }) }))

const guide = (status: string) => ({ color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', original_url: '', location: { name: '' }, user_notes: '', status })

describe('電腦的攻略：排好了沒看行程', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        const store = useTripStore()
        store.days = [{ dateStr: '1/4 (Mon)', events: [{ id: 'e', title: '太宰府', time: '10:00', category: 'sight', location: '' }] }] as never
        // 狀態都還寫「想去」，太宰府其實已經在行程裡
        store.attractionGuides = { 太宰府: guide('want_to_go'), 柳川: guide('want_to_go'), 門司港: guide('visited') } as never
    })
    const open = () => mount(GuidesSplit, { props: { guides: useTripStore().attractionGuides }, global: { stubs: { 'font-awesome-icon': true } } })

    it('還沒排只算不在行程裡、也沒去過的；請 AI 排也只排這些', async () => {
        useTripStore().settings.aiSettings = { apiKey: 'k' } as never
        const w = open()
        expect(w.find('[data-test="guides-todo"]').text()).toBe('還沒排 1')
        expect(w.find('[data-test="guides-done"]').text()).toBe('排好的 2')
        await w.find('[data-test="open-pool-plan"]').trigger('click')
        expect(w.emitted('plan-pool')).toEqual([[['柳川']]])
    })

    it('不能用 AI 就沒有「依票數排進行程」', () => {
        expect(open().find('[data-test="open-pool-plan"]').exists()).toBe(false)
    })

    it('標成去過了，再按一次改回來', async () => {
        const w = open()
        await w.find('[data-test="guides-todo"]').trigger('click')
        await w.find('[data-test="guide-visited"]').trigger('click')
        expect(w.emitted('set-status')).toEqual([['柳川', 'visited']])
    })
})
