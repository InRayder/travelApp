import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const proxyGenerate = vi.fn()
vi.mock('../../services/aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import TripCheckModal from '../TripCheckModal.vue'
import { aiAccess } from '../../services/aiProxy'
import { useTripStore } from '../../stores/trip'

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    proxyGenerate.mockReset()
    Object.assign(aiAccess, { available: true, hasAccess: true })
})

const setup = () => {
    const store = useTripStore()
    store.initBlankTrip('t1', '測試')
    store.startDate = '2027-01-04'
    store.days = [{ dateStr: '1/4', events: [
        { id: 'a', title: '太宰府', location: '', category: 'fun', time: '10:00', endTime: '12:00', cost: 0 },
        { id: 'b', title: '博物館', location: '', category: 'fun', time: '11:30', cost: 0, transports: [{ type: 'walk', duration: 10 }] },
    ] }] as any
    const w = mount(TripCheckModal, { props: { isOpen: true }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
    return { store, w }
}

describe('行程體檢畫面', () => {
    it('列出問題，一鍵修正後問題消失', async () => {
        const { store, w } = setup()
        expect(w.find('[data-test="check-summary"]').text()).toContain('1 個建議處理')
        await w.find('[data-test="fix-0:overlap:b"]').trigger('click')
        expect(store.days[0].events.find(e => e.id === 'b')?.time).toBe('12:10')
        expect(w.find('[data-test="check-ok"]').exists()).toBe(true)
    })

    it('AI 查公休，移到備案', async () => {
        const { store, w } = setup()
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ issues: [{ day: 1, title: '太宰府', kind: 'closed', message: '這天休息' }] }) })
        await w.find('[data-test="check-ai"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="issue-closed"]').text()).toContain('這天休息')
        await w.find('[data-test="issue-closed"] [data-test^="fix-"]').trigger('click')
        expect(store.days[0].events.map(e => e.id)).toEqual(['b'])
        expect(store.backups.map(e => e.id)).toContain('a')
        expect(w.find('[data-test="issue-closed"]').exists()).toBe(false)
    })
})
