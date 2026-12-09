import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'

const members = [
    { uid: 'owner', name: '擁有者', role: 'owner' },
    { uid: 'me', name: '我自己', role: 'member' }
]
vi.mock('../../composables/useTravelerLinks', () => ({
    useTravelerLinks: () => ({
        members: computed(() => members),
        myTraveler: computed(() => 'tb'),
        byTraveler: computed(() => ({ ta: members[0], tb: members[1] }))
    })
}))
import SettingsTripTab from '../settings/SettingsTripTab.vue'

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

describe('共用行程的旅伴名稱', () => {
    it('成員只有自己那一格能改，其他格 disabled（不能點進去）並顯示鎖頭', () => {
        const store = useTripStore()
        store.travelers = ['ta', 'tb', 'tc']
        store.travelerNames = { ta: '阿明', tb: '小美', tc: '阿華' }
        const list = useTripListStore()
        list.trips = [{ id: 'trip1', role: 'member', canEdit: true, canExpense: true } as any]
        list.activeTripId = 'trip1' as any
        const auth = useAuthStore()
        ;(auth as any).user = { uid: 'me' }
        const w = mount(SettingsTripTab, { global: { stubs: { 'font-awesome-icon': true } } })
        const inputs = w.findAll('[data-test="traveler-name"]')
        expect(inputs.map(i => (i.element as HTMLInputElement).disabled)).toEqual([true, false, true])
        expect(w.findAll('[data-test="traveler-locked"]').length).toBe(1)
    })
})
