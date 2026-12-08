import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useTripStore } from '../../stores/trip'
import type { Expense } from '../../stores/types'
import ExpenseModal from '../ExpenseModal.vue'

const stubs = { 'font-awesome-icon': true, transition: false }

const customExpense = (): Expense => ({
    id: 'e1', title: '晚餐', amount: 1200, currency: 'JPY', category: 'food', payer: '小明',
    splitMethod: 'custom', involved: ['小明', '阿華'], customShares: { 小明: 500, 阿華: 700 }, date: '2026-09-10', split: []
})

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    const store = useTripStore()
    store.travelers = ['小明', '阿華']
    if (!store.days.length) store.loadExampleData()
    store.travelers = ['小明', '阿華']
})

const shareValues = (w: ReturnType<typeof mount>) => ['小明', '阿華'].map(p => Number((w.find(`[data-test="share-${p}"]`).element as HTMLInputElement).value))

describe('ExpenseModal 自訂分攤', () => {
    it('打開別人存好的自訂分攤，金額原封不動，儲存後也一樣', async () => {
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: null }, global: { stubs } })
        // 表單原本是均分（例如上一次開的是新記帳），再打開一筆自訂分攤
        await w.setProps({ isOpen: true })
        await w.setProps({ isOpen: false })
        await w.setProps({ initialData: customExpense(), isOpen: true })
        await flushPromises()
        expect(shareValues(w)).toEqual([500, 700])
        await w.findAll('button').find(b => b.text() === '儲存支出')!.trigger('click')
        const saved = w.emitted('save')![0][0] as Expense
        expect(saved.customShares).toEqual({ 小明: 500, 阿華: 700 })
        expect(saved.amount).toBe(1200)
    })

    it('儲存的資料不和表單共用物件', async () => {
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: customExpense() }, global: { stubs } })
        await w.setProps({ isOpen: true })
        await w.findAll('button').find(b => b.text() === '儲存支出')!.trigger('click')
        const saved = w.emitted('save')![0][0] as Expense
        await w.find('[data-test="share-小明"]').setValue(900)
        expect(saved.customShares!['小明']).toBe(500)
    })

    it('按「自訂」才平均分配；改一個人的金額，另一個人自動補差額', async () => {
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: null }, global: { stubs } })
        await w.setProps({ isOpen: true })
        await w.find('input[type="number"]').setValue(1000)
        await w.findAll('button').find(b => b.text() === '自訂')!.trigger('click')
        expect(shareValues(w)).toEqual([500, 500])
        const input = w.find('[data-test="share-小明"]')
        await input.setValue(300)
        await input.trigger('input')
        expect(shareValues(w)).toEqual([300, 700])
    })

    it('分攤合計不等於總金額時不能儲存', async () => {
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: { ...customExpense(), customShares: { 小明: 500, 阿華: 600 } } }, global: { stubs } })
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="share-total"]').text()).toContain('差 少 100')
        await w.findAll('button').find(b => b.text() === '儲存支出')!.trigger('click')
        expect(w.emitted('save')).toBeUndefined()
    })
})

describe('記帳用 id 更新', () => {
    it('陣列順序變了也改到正確那筆', () => {
        const store = useTripStore()
        store.expenses = [customExpense(), { ...customExpense(), id: 'e2', title: '午餐' }]
        // 打開 e1 時它在索引 0；同步後別人新增一筆排到前面
        store.expenses.unshift({ ...customExpense(), id: 'e0', title: '早餐' })
        store.updateExpense('e1', 0, { ...customExpense(), title: '晚餐改' })
        expect(store.expenses.map(e => e.title)).toEqual(['早餐', '晚餐改', '午餐'])
        store.removeExpenseById('e2', 0)
        expect(store.expenses.map(e => e.id)).toEqual(['e0', 'e1'])
    })
})

describe('ExpenseModal 日期', () => {
    it('可以選擇行程中的某一天，儲存時帶上該日期', async () => {
        const store = useTripStore()
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: null }, global: { stubs } })
        await w.setProps({ isOpen: true })
        const second = store.days[1].dateStr.split(' ')[0]
        await w.find('[data-test="expense-date"]').setValue(second)
        await w.find('input[type="number"]').setValue(500)
        await w.find('input[placeholder="e.g. 拉麵"]').setValue('咖啡')
        await w.findAll('button').find(b => b.text() === '儲存支出')!.trigger('click')
        expect((w.emitted('save')![0][0] as Expense).date).toBe(second)
    })

    it('舊資料的日期不在行程內時仍保留為選項', async () => {
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: customExpense() }, global: { stubs } })
        await w.setProps({ isOpen: true })
        const sel = w.find('[data-test="expense-date"]').element as HTMLSelectElement
        expect(sel.value).toBe('2026-09-10')
    })
})
