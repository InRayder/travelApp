import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {}, path: '/accounting' }), useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('../../composables/useTravelerLinks', () => ({
    useTravelerLinks: () => ({ disputed: computed(() => new Set()), members: computed(() => []), myTraveler: computed(() => ''), byTraveler: computed(() => ({})) })
}))
import AccountingView from '../AccountingView.vue'

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

const exp = (id: string, title: string) => ({ id, title, amount: 1000, currency: 'JPY', category: 'food', date: '2026-01-01', payer: 'A', split: ['A', 'B'], involved: ['A', 'B'], splitMethod: 'average' } as any)

describe('桌面版記帳：點另一筆直接切換', () => {
    it('面板開著點第二筆，不會先關掉，內容直接換成第二筆', async () => {
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
        const store = useTripStore()
        store.travelers = ['A', 'B']
        store.settings.currency = 'JPY'
        store.expenses = [exp('e1', '拉麵'), exp('e2', '壽司')]
        const w = mount(AccountingView, { attachTo: document.body, global: { stubs: { 'font-awesome-icon': true, transition: false, PaymentAccountsModal: true } } })
        const rows = () => w.findAll('[data-expense-row]')
        const titleOf = () => (w.find('[data-test="expense-panel"] input[placeholder="e.g. 拉麵"]').element as HTMLInputElement).value
        await rows().find(r => r.text().includes('拉麵'))!.trigger('click')
        await flushPromises()
        expect(titleOf()).toBe('拉麵')
        await rows().find(r => r.text().includes('壽司'))!.trigger('click')
        await flushPromises()
        expect(w.find('[data-test="expense-panel"]').exists()).toBe(true)
        expect(titleOf()).toBe('壽司')
        // 再點同一筆才關閉
        await rows().find(r => r.text().includes('壽司'))!.trigger('click')
        await flushPromises()
        expect((w.findComponent({ name: 'ExpenseModal' }).props() as any).isOpen).toBe(false)
        w.unmount()
    })
})
