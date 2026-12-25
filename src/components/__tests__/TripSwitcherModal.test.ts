import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }), useRoute: () => ({ query: {} }) }))
vi.mock('../../services/cloudSync', () => ({ uploadLocalTrip: vi.fn(), deleteTrip: vi.fn() }))

import TripSwitcherModal from '../TripSwitcherModal.vue'

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    push.mockClear()
})

describe('TripSwitcherModal 新增行程', () => {
    it('按「新增行程」關掉清單，打開規劃頁', async () => {
        const wrapper = mount(TripSwitcherModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await wrapper.setProps({ isOpen: true })
        await wrapper.find('[data-test="new-trip"]').trigger('click')
        expect(push).toHaveBeenCalledWith('/plan')
        expect(wrapper.emitted('close')).toBeTruthy()
    })
})
