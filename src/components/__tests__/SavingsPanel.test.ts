import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const proxyGenerate = vi.fn()
vi.mock('../../services/aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})
import SavingsPanel from '../savings/SavingsPanel.vue'
import { aiAccess } from '../../services/aiProxy'
import { passSearch } from '../../services/passAi'
import { useTripStore } from '../../stores/trip'

const setup = () => {
    const store = useTripStore()
    store.initBlankTrip('t1', '測試')
    store.startDate = '2027-01-04'
    store.days = [
        { dateStr: '1/4', events: [{ id: 'a', title: '博多 → 由布院', location: '', category: 'transport', time: '09:00', cost: 6130, transports: [{ type: 'express', company: 'JR九州', cost: 6130 }] }] },
        { dateStr: '1/5', events: [{ id: 'b', title: '門司港', location: '', category: 'fun', time: '10:00', cost: 0, transports: [{ type: 'public', company: 'JR九州' }] }] },
    ] as any
    const w = mount(SavingsPanel, { global: { stubs: { 'font-awesome-icon': true } } })
    return { store, w }
}
const reply = (data: unknown) => proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify(data), model: 'm', used: 1, limit: 50, grounding: { sources: [], suggestions: '<a href="https://google.com">建議</a>' } })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    proxyGenerate.mockReset()
    Object.assign(aiAccess, { available: true, hasAccess: true })
    Object.assign(passSearch, { tripId: '', candidates: null, loadingId: null, error: '' })
})

describe('省錢分頁', () => {
    it('不用 AI：自己加一張、試算、套用、取消', async () => {
        const { store, w } = setup()
        await w.find('[data-test="pass-add"]').trigger('click')
        await w.find('[data-test="pass-name"]').setValue('北九州周遊券')
        await w.find('[data-test="pass-price"]').setValue('5000')
        await w.find('[data-test="pass-days"]').setValue('3')
        await w.find('[data-test="pass-covers"]').setValue('JR九州')
        await w.find('[data-test="pass-form"]').trigger('submit')
        expect(store.passes[0]).toMatchObject({ price: 5000, days: 3, imageUrl: '' })
        const n = store.travelers.length
        expect(w.find('[data-test="savings-amount"]').text()).toBe(`¥${(1130 * n).toLocaleString()}`)
        expect(w.find('[data-test="pass-verdict"]').text()).toBe('建議買')
        expect(w.find('[data-test="pass-detail"]').exists()).toBe(false)
        expect(w.find('[data-test="savings-missing"]').text()).toContain('1 段')
        await w.find('[data-test="savings-apply-best"]').trigger('click')
        expect(w.find('[data-test="savings-applied"]').exists()).toBe(true)
        await w.find('[data-test="pass-toggle"]').trigger('click')
        expect(store.days[0].events[0].cost).toBe(0)
        expect(store.days[1].events[0].transports![0].passId).toBe(store.passes[0].id)
        expect(w.find('[data-test="pass-apply"]').exists()).toBe(false)
        await w.find('[data-test="pass-unapply"]').trigger('click')
        expect(store.days[0].events[0].cost).toBe(6130)
        expect(proxyGenerate).not.toHaveBeenCalled()
    })

    it('票券不划算：直接說單買最省', async () => {
        const { store, w } = setup()
        store.addPass({ name: '貴的券', imageUrl: '', price: 9000, currency: 'JPY', days: 3, covers: 'JR九州' })
        await w.vm.$nextTick()
        expect(w.find('[data-test="savings-none"]').text()).toBe('單買就是最省的')
        expect(w.find('[data-test="pass-verdict"]').text()).toBe('不用買')
        expect(w.find('[data-test="pass-result"]').text()).toContain('多花')
    })

    it('AI 補票價：先填進欄位標 AI 估價，按存才寫進行程', async () => {
        const { store, w } = setup()
        reply({ fares: [{ leg: 0, fare: 340, note: '普通車' }] })
        await w.find('[data-test="savings-ai-fares"]').trigger('click')
        await flushPromises()
        expect(w.text()).toContain('AI 估價：普通車')
        expect(w.find('[data-test="search-suggestion-frame"]').attributes('sandbox')).not.toContain('allow-scripts')
        expect(store.days[1].events[0].transports![0].cost).toBeUndefined()
        await w.find('[data-test="savings-fares-save"]').trigger('click')
        expect(store.days[1].events[0].transports![0]).toMatchObject({ cost: 340, fareAi: true })
        expect(w.find('[data-test="savings-missing"]').exists()).toBe(false)
    })

    it('AI 找票券：候選不會自動存，核對後按存才進票券，勾選跟著留下', async () => {
        const { store, w } = setup()
        reply({ passes: [{ name: '周遊券', price: 5000, currency: 'JPY', days: 3, flexible: false, covers: 'JR九州', conditions: '', official: 'https://www.jrkyushu.co.jp/', source: 'https://blog.example/', legs: [0] }] })
        await w.find('[data-test="pass-find"]').trigger('click')
        await flushPromises()
        expect(store.passes).toHaveLength(0)
        // AI 沒讀過對得上的網頁：直接說，並給「找官網」
        expect(w.find('[data-test="evidence-none"]').exists()).toBe(true)
        expect(w.find('[data-test="pass-site-link"]').text()).toBe('找官網')
        expect(w.find('[data-test="savings-amount"]').exists()).toBe(true)
        expect(w.find('[data-test="savings-apply-best"]').exists()).toBe(false)
        expect(w.find('[data-test="savings-check-first"]').exists()).toBe(true)
        await w.find('[data-test="pass-pick"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="pass-source-find"]').exists()).toBe(true)
        await w.find('[data-test="pass-form"]').trigger('submit')
        expect(store.passes[0]).toMatchObject({ name: '周遊券', price: 5000, coverKeys: ['a:0'] })
        expect(w.find('[data-test="pass-pick"]').exists()).toBe(false)
    })

    it('關掉畫面會繼續找，回來看得到；失敗會寫原因', async () => {
        const { w } = setup()
        let done!: (v: unknown) => void
        proxyGenerate.mockReturnValueOnce(new Promise(r => { done = r }))
        await w.find('[data-test="pass-find"]').trigger('click')
        expect(w.find('[data-test="pass-find-wait"]').exists()).toBe(true)
        w.unmount()
        done({ text: JSON.stringify({ passes: [{ name: '周遊券', price: 5000, currency: 'JPY', days: 3, legs: [0] }] }), model: 'm', used: 1, limit: 50 })
        await flushPromises()
        const again = mount(SavingsPanel, { global: { stubs: { 'font-awesome-icon': true } } })
        expect(again.find('[data-test="pass-card"]').text()).toContain('周遊券')
        // AI 沒附官網就給「找官網」
        expect(again.find('[data-test="pass-site-link"]').text()).toBe('找官網')
        proxyGenerate.mockRejectedValueOnce(new Error('壞了'))
        await again.find('[data-test="pass-find"]').trigger('click')
        await flushPromises()
        expect(again.find('[data-test="pass-find-error"]').exists()).toBe(true)
    })

    it('刪掉已套用的票券，車資改回單買', () => {
        const { store } = setup()
        store.addPass({ name: 'x', imageUrl: '', price: 100, currency: 'JPY' })
        const id = store.passes[0].id
        store.bindPassLegs(id, ['a:0'])
        store.updatePass(id, { price: undefined })
        expect(store.days[0].events[0].cost).toBe(6130)
        store.updatePass(id, { price: 200 })
        expect(store.days[0].events[0].cost).toBe(0)
        store.removePass(id)
        expect(store.days[0].events[0].cost).toBe(6130)
        expect(store.days[0].events[0].transports![0].passId).toBeUndefined()
    })
})
