import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const proxyGenerate = vi.fn()
vi.mock('../../services/aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})
import DealsSection from '../savings/DealsSection.vue'
import MyCards from '../cards/MyCards.vue'
import ExpenseModal from '../ExpenseModal.vue'
import DiscountModal from '../DiscountModal.vue'
import { aiAccess } from '../../services/aiProxy'
import { dealSearch } from '../../services/dealAi'
import { myCards } from '../../services/myCards'
import { useTripStore } from '../../stores/trip'

const global = { stubs: { 'font-awesome-icon': true, transition: false } }
const reply = (data: unknown) => proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify(data), model: 'm', used: 1, limit: 50, grounding: { sources: [{ url: 'https://vertexaisearch.cloud.google.com/r/1', title: 'canalcity.co.jp' }, { url: 'https://vertexaisearch.cloud.google.com/r/2', title: 'bank.tw' }], suggestions: '<a href="https://google.com">建議</a>' } })
const trip = () => {
    const store = useTripStore()
    store.initBlankTrip('t1', '測試')
    store.startDate = '2027-01-04'
    store.days = [{ dateStr: '1/4', events: [{ id: 'a', title: '運河城', location: '', category: 'shop', time: '10:00', cost: 0 }] }] as any
    return store
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    proxyGenerate.mockReset()
    Object.assign(aiAccess, { available: true, hasAccess: true })
    Object.assign(dealSearch, { tripId: '', candidates: null, loadingId: null, error: '' })
    myCards.uid = ''
    myCards.cards = []
})

describe('優惠', () => {
    it('AI 找到的不會自動存，按了才進那一站；代碼標未驗證', async () => {
        const store = trip()
        const w = mount(DealsSection, { global })
        reply({ deals: [{ stop: 0, name: '5% OFF', terms: '出示護照', until: '', code: 'JP5', official: 'https://canalcity.co.jp/', source: 'https://blog.example/', quote: '5%OFFクーポン' }] })
        await w.find('[data-test="deals-find"]').trigger('click')
        await flushPromises()
        expect(store.days[0].events[0].discounts).toBeUndefined()
        expect(w.find('[data-test="discount-unverified"]').exists()).toBe(true)
        expect(w.find('[data-test="evidence-page"]').attributes('href')).toBe('https://vertexaisearch.cloud.google.com/r/1')
        expect(w.find('[data-test="search-suggestion-frame"]').exists()).toBe(true)
        expect(w.find('[data-test="pass-site-link"]').text()).toBe('找官網')
        expect(w.find('[data-test="evidence-quote"]').text()).toContain('5%OFFクーポン')
        await w.find('[data-test="deal-save"]').trigger('click')
        expect(store.days[0].events[0].discounts![0]).not.toHaveProperty('quote')
        expect(store.days[0].events[0].discounts).toMatchObject([{ name: '5% OFF', code: 'JP5' }])
        expect(w.find('[data-test="deal-found"]').exists()).toBe(false)
        expect(w.find('[data-test="deals-saved"]').text()).toContain('1 個優惠')
    })
    it('舊的優惠（只有名稱、連結）照樣看得到，危險連結不能點', () => {
        const w = mount(DiscountModal, { props: { isOpen: true, discounts: [{ name: '舊券', url: 'http://a.jp' }, { name: '壞', url: 'javascript:alert(1)' }] }, global })
        expect(w.findAll('[data-test="discount-item"]')).toHaveLength(2)
        expect(w.findAll('[data-test="discount-link"]')).toHaveLength(1)
    })
})

describe('我的信用卡', () => {
    it('新增、比較出主刷、刪除要按兩次', async () => {
        trip()
        const w = mount(MyCards, { global })
        for (const [name, rate, fee] of [['甲卡', '3', '1.5'], ['乙卡', '2.5', '0']]) {
            await w.find('[data-test="card-add"]').trigger('click')
            await w.find('[data-test="card-name"]').setValue(name)
            await w.find('[data-test="card-rate"]').setValue(rate)
            await w.find('[data-test="card-fee"]').setValue(fee)
            await w.find('[data-test="card-form"]').trigger('submit')
            await flushPromises()
        }
        expect(w.findAll('[data-test="card-net"]').map(x => x.text())).toEqual(['2.5%', '1.5%'])
        expect(w.findAll('[data-test="card-row"]')[0].find('[data-test="card-main"]').exists()).toBe(true)
        await w.findAll('[data-test="card-remove"]')[0].trigger('click')
        expect(myCards.cards).toHaveLength(2)
        await w.findAll('[data-test="card-remove"]')[0].trigger('click')
        expect(myCards.cards.map(c => c.name)).toEqual(['甲卡'])
    })
    it('AI 查卡只填欄位，按存才存', async () => {
        trip()
        const w = mount(MyCards, { global })
        await w.find('[data-test="card-add"]').trigger('click')
        await w.find('[data-test="card-name"]').setValue('甲卡')
        reply({ found: true, rate: 3, bonusRate: 8, fee: 1.5, cap: 500, until: '', note: '要登錄', official: 'https://bank.tw/', source: 'https://bank.tw/', quote: '海外消費 3% 回饋' })
        await w.find('[data-test="card-lookup"]').trigger('click')
        await flushPromises()
        expect((w.find('[data-test="card-bonus"]').element as HTMLInputElement).value).toBe('8')
        expect(w.find('[data-test="card-verify"]').text()).toContain('海外消費 3% 回饋')
        expect(w.find('[data-test="evidence-page"]').attributes('href')).toBe('https://vertexaisearch.cloud.google.com/r/2')
        expect(myCards.cards).toHaveLength(0)
        await w.find('[data-test="card-form"]').trigger('submit')
        expect(myCards.cards[0]).toMatchObject({ rate: 3, bonusRate: 8, cap: 500 })
        // AI 寫的網址不存，免得之後點進去找不到
        expect(myCards.cards[0].source).toBeUndefined()
    })
    it('記帳：沒有卡不出現；選了存代號，改台幣就拿掉，別人的卡不動', async () => {
        const store = trip()
        store.travelers = ['我', '小美']
        const open = async (initialData: any) => {
            const w = mount(ExpenseModal, { props: { isOpen: false, initialData }, global })
            await w.setProps({ isOpen: true })
            return w
        }
        const base = { id: 'e', title: '晚餐', amount: 10000, currency: 'JPY', category: 'food', payer: '我', split: [], splitMethod: 'average', involved: ['我'], date: '1/4' }
        const saveOf = async (w: any) => {
            await w.findAll('button').find((b: any) => b.text() === '儲存支出')!.trigger('click')
            return w.emitted('save')!.at(-1)![0]
        }
        expect((await open(base)).find('[data-test="expense-card"]').exists()).toBe(false)
        myCards.cards = [{ id: 'c1', name: '甲卡', rate: 3, fee: 1.5, bonusRate: 8 }]
        const w = await open(base)
        await w.find('[data-test="expense-card-option"]').trigger('click')
        await w.find('[data-test="expense-card-bonus"]').setValue(true)
        expect(await saveOf(w)).toMatchObject({ card: 'c1', cardBonus: true })
        // 改成別人付：卡片收起來，也不會存
        const other = await open({ ...base, payer: '小美', card: 'c1' })
        expect(other.find('[data-test="expense-card"]').exists()).toBe(false)
        expect((await saveOf(other)).card).toBeUndefined()
        const twd = await saveOf(await open({ ...base, currency: 'TWD', card: 'c1', cardBonus: true }))
        expect(twd.card).toBeUndefined()
        expect(twd.cardBonus).toBeUndefined()
        expect((await saveOf(await open({ ...base, payer: '小美', card: '別人的卡' }))).card).toBe('別人的卡')
    })
})
