import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'

vi.mock('../../composables/useTravelerLinks', () => ({
    useTravelerLinks: () => ({
        disputed: computed(() => new Set()),
        members: computed(() => []),
        myTraveler: computed(() => '小明'),
        byTraveler: computed(() => ({
            小明: { uid: 'u1', traveler: '小明', payments: [{ bank: '822', account: '1111' }] },
            阿華: { uid: 'u2', traveler: '阿華' }
        }))
    })
}))

import PaymentAccountsModal from '../tablet/PaymentAccountsModal.vue'

const stubs = { 'font-awesome-icon': true }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
})

describe('收款帳號視窗', () => {
    it('綁定帳號且本人填過的只能看；其他人可以代填', async () => {
        const store = useTripStore()
        const w = mount(PaymentAccountsModal, { props: { isOpen: true, travelers: ['小明', '阿華', '阿美'] }, global: { stubs } })
        expect(w.find('[data-test="acc-own-小明-0"]').text()).toContain('822 1111')
        expect(w.find('[data-test="acc-bank-小明-0"]').exists()).toBe(false)
        expect(w.text()).toContain('到設定修改')
        // 阿華綁定了但沒填：可以代填
        expect(w.find('[data-test="acc-bank-阿華-0"]').exists()).toBe(true)
        await w.find('[data-test="acc-bank-阿美-0"]').setValue('812')
        await w.find('[data-test="acc-number-阿美-0"]').setValue('2222')
        await w.find('[data-test="acc-save"]').trigger('click')
        expect(store.settings.paymentAccounts).toEqual({ 阿美: [{ bank: '812', account: '2222' }] })
    })

    it('按「到設定修改」打開設定的帳號頁', async () => {
        const store = useTripStore()
        const w = mount(PaymentAccountsModal, { props: { isOpen: true, travelers: ['小明'] }, global: { stubs } })
        await w.findAll('button').find(b => b.text() === '到設定修改')!.trigger('click')
        expect(store.isSettingsOpen).toBe(true)
        expect(store.settingsTab).toBe('pay')
        expect(w.emitted('close')).toBeTruthy()
    })
})
