import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'

vi.mock('../../composables/useTravelerLinks', () => ({
    useTravelerLinks: () => ({ disputed: computed(() => new Set()), members: computed(() => []), myTraveler: computed(() => ''), byTraveler: computed(() => ({})) })
}))
import AccountingDashboard from '../tablet/AccountingDashboard.vue'

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

const setup = () => {
    const store = useTripStore()
    store.travelers = ['A', 'B']
    store.expenses = [{ id: 'e1', title: 'x', amount: 1000, currency: 'JPY', category: 'food', date: '2026-01-01', payer: 'A', split: ['A', 'B'], involved: ['A', 'B'], splitMethod: 'average' } as any]
    store.settings.currency = 'JPY'
    const w = mount(AccountingDashboard, { global: { stubs: { 'font-awesome-icon': true, PaymentAccountsModal: true, TransferQrModal: true } } })
    return { store, w }
}

describe('結算鎖定', () => {
    it('沒結算前只是預覽，不能標記已轉帳', () => {
        const { w } = setup()
        expect(w.find('[data-test="preview-0"]').text()).toContain('B → A')
        expect(w.find('[data-test="transfer-done-0"]').exists()).toBe(false)
        expect(w.find('[data-test="settle-lock"]').exists()).toBe(true)
    })

    it('結算後記帳鎖住，才能標記已轉帳；取消結算後恢復', async () => {
        const { store, w } = setup()
        await w.find('[data-test="settle-lock"]').trigger('click')
        await w.find('[data-test="settle-lock-confirm"]').trigger('click')
        await flushPromises()
        expect(store.settlement?.transfers).toEqual([{ from: 'B', to: 'A', amount: 500 }])
        // 鎖住後不能新增、刪除記帳
        store.addExpenseRecord({ id: 'e2', title: 'y', amount: 1, currency: 'JPY', category: 'food', date: '', payer: 'A', split: ['A'] } as any)
        store.removeExpenseById('e1', 0)
        expect(store.expenses.map(e => e.id)).toEqual(['e1'])
        // 標記已轉帳、復原：不會新增或刪除記帳
        await w.find('[data-test="transfer-done-0"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="transfer-paid-0"]').exists()).toBe(true)
        expect(w.find('[data-test="settle-all-paid"]').exists()).toBe(true)
        await w.find('[data-test="transfer-unpaid-0"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="transfer-paid-0"]').exists()).toBe(false)
        expect(w.find('[data-test="transfer-done-0"]').exists()).toBe(true)
        expect(store.expenses.length).toBe(1)
        // 取消結算
        await w.find('[data-test="settle-unlock"]').trigger('click')
        await w.find('[data-test="settle-unlock-confirm"]').trigger('click')
        await flushPromises()
        expect(store.settlement).toBeNull()
        store.addExpenseRecord({ id: 'e2', title: 'y', amount: 1, currency: 'JPY', category: 'food', date: '', payer: 'A', split: ['A'] } as any)
        expect(store.expenses.length).toBe(2)
    })

    it('結算狀態存在本機，重新載入還在', async () => {
        const { store, w } = setup()
        store.id = 'trip-x'
        await w.find('[data-test="settle-lock"]').trigger('click')
        await w.find('[data-test="settle-lock-confirm"]').trigger('click')
        await flushPromises()
        setActivePinia(createPinia())
        const again = useTripStore()
        again.loadData('trip-x')
        expect(again.settlement?.transfers.length).toBe(1)
    })
})

import ExpenseModal from '../ExpenseModal.vue'
describe('結算後的記帳畫面', () => {
    it('記一筆按鈕顯示鎖頭，點了會提示；打開舊記帳只能看', async () => {
        const { store, w } = setup()
        store.setLocalSettlement({ lockedAt: '2026-01-02T00:00:00Z', currency: 'JPY', transfers: [], paid: {} })
        await flushPromises()
        expect(w.find('[data-test="acc-add"]').classes()).toContain('opacity-50')
        const { useNotificationStore } = await import('../../stores/notification')
        const n = useNotificationStore()
        expect(store.guardExpense()).toBe(false)
        expect(n.notifications.some((x: any) => x.message.includes('已經結算'))).toBe(true)
        const m = mount(ExpenseModal, { props: { isOpen: true, initialData: store.expenses[0] }, global: { stubs: { 'font-awesome-icon': true } } })
        expect(m.find('[data-test="expense-locked"]').exists()).toBe(true)
        expect(m.text()).not.toContain('儲存支出')
        // 所有欄位都不能改
        expect(m.findAll('fieldset').every(f => f.attributes('disabled') !== undefined)).toBe(true)
        expect(m.findAll('fieldset').length).toBeGreaterThan(0)
        expect((m.find('fieldset input').element as HTMLInputElement).matches(':disabled')).toBe(true)
    })
})
