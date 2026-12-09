import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'

vi.mock('../../composables/useTravelerLinks', () => ({
    useTravelerLinks: () => ({ members: computed(() => []), myTraveler: computed(() => ''), byTraveler: computed(() => ({})) })
}))
import AccountingDashboard from '../tablet/AccountingDashboard.vue'

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

describe('已轉帳復原', () => {
    it('按復原後不會跳回已轉帳', async () => {
        const store = useTripStore()
        store.travelers = ['A', 'B']
        store.expenses = [{ id: 'e1', title: 'x', amount: 1000, currency: 'JPY', category: 'food', date: '2026-01-01', payer: 'A', split: ['A', 'B'], involved: ['A', 'B'], splitMethod: 'average' } as any]
        store.settings.currency = 'JPY'
        const w = mount(AccountingDashboard, { global: { stubs: { 'font-awesome-icon': true, PaymentAccountsModal: true } } })
        await w.find('[data-test="transfer-done-0"]').trigger('click')
        await flushPromises()
        expect(w.findAll('[data-test^="settled-"]').length).toBe(1)
        await w.find('[data-test^="settled-"] button').trigger('click')
        await flushPromises()
        await new Promise(r => setTimeout(r, 300))
        expect(store.expenses.length).toBe(1)
        expect(w.findAll('[data-test^="settled-"]').length).toBe(0)
    })
})
