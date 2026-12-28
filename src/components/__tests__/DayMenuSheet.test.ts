import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DayMenuSheet from '../phone/DayMenuSheet.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push: vi.fn() }) }))
beforeEach(() => { setActivePinia(createPinia()) })

const open = (p = {}) => mount(DayMenuSheet, {
    props: { isOpen: true, title: '1/6', dayIndex: 0, checkCount: 0, bookingCount: 0, backups: [{ id: 'b', title: '太宰府', location: '', time: '', category: 'sight' }] as never, cost: { day: '¥0', total: '¥0' } as never, ...p },
    global: { stubs: { 'font-awesome-icon': true, transition: false } },
})

describe('手機這一天的「⋯」', () => {
    it('省錢自己一行，按了直接打開', async () => {
        const w = open()
        await w.find('[data-test="open-savings"]').trigger('click')
        expect(w.emitted('savings')).toHaveLength(1)
        expect(w.emitted('close')).toHaveLength(1)
    })

    it('備案在原地展開，排回這一天才關掉', async () => {
        const w = open()
        expect(w.find('[data-test="day-backups"]').exists()).toBe(false)
        await w.find('[data-test="open-backups"]').trigger('click')
        expect(w.emitted('close')).toBeUndefined()
        expect(w.find('[data-test="day-backups"]').text()).toContain('太宰府')
        await w.find('[aria-label="加入行程"]').trigger('click')
        expect(w.emitted('promote-backup')).toEqual([[0]])
        expect(w.emitted('close')).toHaveLength(1)
    })

    it('從「找東西」過來，備案已經展開', () => {
        expect(open({ startBackups: true }).find('[data-test="day-backups"]').exists()).toBe(true)
    })
})
