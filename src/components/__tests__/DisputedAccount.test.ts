import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { syncState } from '../../services/cloudSync'
import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import AccountingDashboard from '../tablet/AccountingDashboard.vue'

const member = (uid: string, traveler: string, account: string) => ({
    uid, name: uid, role: 'member', canEdit: true, canExpense: true, traveler,
    payments: [{ id: uid, bankCode: '808', account }]
}) as any

function setup(members: any[]) {
    const store = useTripStore(), list = useTripListStore()
    list.trips = [{ id: 't1', title: 'x', cloud: true, role: 'owner' }] as any
    list.activeTripId = 't1'
    useAuthStore().user = { uid: 'me', name: '我' } as any
    syncState.tripId = 't1'
    syncState.members = members
    store.travelers = ['A', 'B']
    store.expenses = [{ id: 'e', title: 'x', amount: 1000, currency: 'JPY', category: 'food', date: '1/4', payer: 'A', split: [], splitMethod: 'average', involved: ['A', 'B'] }]
    store.settlement = { lockedAt: '2027-01-10T00:00:00Z', currency: 'JPY', transfers: [{ from: 'B', to: 'A', amount: 500 }], paid: {} } as any
    return mount(AccountingDashboard, { global: { stubs: { 'font-awesome-icon': true, PaymentAccountsModal: true, TransferQrModal: true } } })
}

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); syncState.members = []; syncState.tripId = null })

describe('收款帳號', () => {
    it('一位旅伴一個帳號：照常顯示', () => {
        const w = setup([member('amy', 'A', '111122223333'), member('me', 'B', '999')])
        expect(w.text()).toContain('3333')
        expect(w.find('[data-test="transfer-disputed-0"]').exists()).toBe(false)
    })

    it('兩個帳號選了同一位旅伴：不顯示收款帳號，改成提醒', () => {
        const w = setup([member('amy', 'A', '111122223333'), member('bob', 'A', '444455556666'), member('me', 'B', '999')])
        expect(w.find('[data-test="transfer-disputed-0"]').exists()).toBe(true)
        expect(w.text()).not.toContain('3333')
        expect(w.text()).not.toContain('6666')
    })
})
