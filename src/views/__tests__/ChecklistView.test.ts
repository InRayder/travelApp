import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ChecklistView from '../ChecklistView.vue'
import ConfirmModal from '../../components/ConfirmModal.vue'
import { useTripStore } from '../../stores/trip'
import { ideaPool } from '../../services/ideaPool'
import { useTripListStore } from '../../stores/tripList'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push: vi.fn() }) }))
vi.mock('../../composables/useLayoutMode', async () => {
    const { ref } = await import('vue')
    return { useLayoutMode: () => ({ isPhone: ref(true) }) }
})

enableAutoUnmount(afterEach)
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

describe('手機的清單', () => {
    it('點圓圈或點文字都能勾，圓圈讀得出是哪一項', async () => {
        const store = useTripStore()
        store.checklists = [{ id: 'pre-trip', name: '行前準備', items: [{ id: 'a', text: '換日幣', checked: false }] }] as any
        const w = mount(ChecklistView, { global: { stubs: { 'font-awesome-icon': true, 'transition-group': false, Teleport: true } } })
        await w.get('[data-test="item-text"]').trigger('click')
        expect(store.checklists[0].items[0].checked).toBe(true)
        expect(w.get('[data-test="item-check"]').attributes('aria-checked')).toBe('true')
        expect(w.get('[data-test="item-check"]').attributes('aria-label')).toContain('換日幣')
        await w.get('[data-test="item-check"]').trigger('click')
        expect(store.checklists[0].items[0].checked).toBe(false)
    })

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
    it('出發前，行前準備每一項可以選什麼時候放到今天頁，別的清單沒有', async () => {
        const store = useTripStore(), start = new Date(Date.now() + 10 * 86400000)
        store.startDate = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`
        store.days = [{ dateStr: '', events: [] }]
        store.checklists = [{ id: 'pre-trip', name: '行前準備', items: [{ id: 'a', text: '跟公司請假', checked: false }] }, { id: 'x', name: '行李', items: [{ id: 'b', text: '外套', checked: false }] }] as any
        const w = mount(ChecklistView, { global: { stubs: { 'font-awesome-icon': true, 'transition-group': false, Teleport: true } } })
        await w.vm.$nextTick()
        expect(store.settings.preTripTasks).toContain('sim')
        const chip = w.find('[data-test="today-chip"]')
        expect(chip.text()).toBe('放到今天頁')
        await chip.trigger('click')
        await w.find('[data-test="today-at-14"]').trigger('click')
        expect(store.checklists[0].items[0].today).toBe(14)
        expect(w.find('[data-test="today-sheet"]').exists()).toBe(false)
        expect(w.find('[data-test="today-chip"]').text()).toBe('今天頁顯示中')
        await w.findAll('button').find(b => b.text() === '行李')!.trigger('click')
        expect(w.findAll('.group:not(.list-leave-active)').filter(r => r.text().includes('外套'))[0].find('[data-test="today-chip"]').exists()).toBe(false)
    })
    it('分成兩份：切換、從大家的搬走要先問；旅伴都退出就合起來看', async () => {
        const store = useTripStore(), list = useTripListStore()
        // 範例行程：小美、阿凱也在
        store.loadData()
        Object.assign(ideaPool, { tripId: list.activeTripId, names: { a: '小美', b: '阿凱' } })
        const w = mount(ChecklistView, { global: { stubs: { 'font-awesome-icon': true, 'transition-group': false, Teleport: true } } })
        expect(w.find('[data-test="list-note"]').text()).toContain('只有你看得到')
        expect(w.text()).toContain('冬季行李')
        expect(w.text()).not.toContain('共同準備')
        await w.find('[data-test="list-all"]').trigger('click')
        expect(w.find('[data-test="list-note"]').text()).toContain('也會勾起來')
        expect(w.text()).toContain('共同準備')
        const shared = () => store.checklists.filter(c => !c.mine).flatMap(c => c.items).length, before = shared()
        await w.find('.group:not(.list-leave-active) [data-test="item-move"]').trigger('click')
        expect(shared()).toBe(before)
        w.findAllComponents(ConfirmModal).find(m => m.props('isOpen'))!.vm.$emit('confirm')
        await w.vm.$nextTick()
        expect(shared()).toBe(before - 1)
        store.checklists = store.checklists.map(({ mine: _m, ...c }) => c)
        await w.vm.$nextTick()
        expect(w.find('[data-test="list-all"]').exists()).toBe(false)
        Object.assign(ideaPool, { tripId: '', names: {} })
    })
})
