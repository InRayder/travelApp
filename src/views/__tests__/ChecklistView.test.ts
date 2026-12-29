import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ChecklistView from '../ChecklistView.vue'
import ConfirmModal from '../../components/ConfirmModal.vue'
import { useTripStore } from '../../stores/trip'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push: vi.fn() }) }))
vi.mock('../../composables/useLayoutMode', async () => {
    const { ref } = await import('vue')
    return { useLayoutMode: () => ({ isPhone: ref(true) }) }
})

enableAutoUnmount(afterEach)
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

describe('手機的清單', () => {
    it('每一項都看得到刪除鈕，確認後只刪那一項', async () => {
        const store = useTripStore()
        store.checklists = [{ id: 'pre-trip', name: '行前準備', items: [{ id: 'a', text: '換日幣', checked: false }, { id: 'b', text: '買網卡', checked: false }] }] as any
        const w = mount(ChecklistView, { global: { stubs: { 'font-awesome-icon': true, 'transition-group': false, Teleport: true } } })
        const buttons = w.findAll('[data-test="item-delete"]')
        expect(buttons).toHaveLength(2)
        // 手機沒有滑鼠停留，靠 hover 才出現等於沒有
        expect(buttons[1].classes()).not.toContain('opacity-0')
        await buttons[1].trigger('click')
        const ask = w.findAllComponents(ConfirmModal).find(m => m.props('isOpen'))!
        expect(ask.props('message')).toContain('買網卡')
        ask.vm.$emit('confirm')
        expect(store.checklists[0].items.map(i => i.text)).toEqual(['換日幣'])
    })
})
