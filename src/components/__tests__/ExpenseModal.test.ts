import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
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

describe('ExpenseModal 存之前先檢查', () => {
    const open = async (data: Partial<Expense> | null = null) => {
        const w = mount(ExpenseModal, { props: { isOpen: false, initialData: data as Expense | null }, global: { stubs } })
        await w.setProps({ isOpen: true })
        return w
    }
    const click = (w: ReturnType<typeof mount>, text: string) => w.findAll('button').find(b => b.text() === text)!.trigger('click')
    const problem = (w: ReturnType<typeof mount>) => w.find('[data-test="expense-problem"]')
    const lunch = (o: Partial<Expense> = {}) => ({ title: '午餐', amount: 1000, currency: 'JPY', category: 'food', payer: '小明', splitMethod: 'average', involved: ['小明', '阿華'], customShares: {}, date: '', ...o }) as Partial<Expense>

    it('少填會說是哪一格，不會按了沒反應，也不會存成 0 元', async () => {
        const w = await open()
        expect(problem(w).exists()).toBe(false)
        await click(w, '儲存支出')
        expect(problem(w).text()).toContain('金額')
        await w.find('input[type="number"]').setValue('')
        await w.find('input[placeholder="e.g. 拉麵"]').setValue('拉麵')
        await click(w, '儲存支出')
        expect(problem(w).text()).toContain('金額')
        expect(w.emitted('save')).toBeUndefined()
        await w.find('input[type="number"]').setValue(980)
        expect(problem(w).exists()).toBe(false)
        await click(w, '儲存支出')
        expect((w.emitted('save')![0][0] as Expense).amount).toBe(980)
    })

    it('一個分攤的人都沒選，不能存', async () => {
        const w = await open(lunch({ involved: [] }))
        await click(w, '儲存支出')
        expect(problem(w).text()).toContain('分攤')
        expect(w.emitted('save')).toBeUndefined()
    })

    it('連點兩次儲存只記一筆；關掉再打開可以再記', async () => {
        const w = await open(lunch())
        void click(w, '儲存支出')
        void click(w, '儲存支出')
        await flushPromises()
        expect(w.emitted('save')).toHaveLength(1)
        await w.setProps({ isOpen: false })
        await w.setProps({ isOpen: true })
        await click(w, '儲存支出')
        expect(w.emitted('save')).toHaveLength(2)
    })

    it('兩支手機在同一毫秒按儲存，編號也不會一樣（不然後到的會蓋掉先到的）', async () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(1798469516628)
        const [a, b] = [await open(), await open()]
        for (const w of [a, b]) {
            await w.find('input[type="number"]').setValue(980)
            await w.find('input[placeholder="e.g. 拉麵"]').setValue('拉麵')
            await click(w, '儲存支出')
        }
        now.mockRestore()
        expect((a.emitted('save')![0][0] as Expense).id).not.toBe((b.emitted('save')![0][0] as Expense).id)
    })

    it('有人的分攤超過總金額、另一個人變成負的，不能存', async () => {
        const w = await open(lunch())
        await click(w, '自訂')
        await w.find('[data-test="share-小明"]').setValue(1500)
        expect(shareValues(w)).toEqual([1500, -500])
        await click(w, '儲存支出')
        expect(problem(w).text()).toContain('負的')
        expect(w.emitted('save')).toBeUndefined()
    })

    it('有小數的金額也能自訂分攤，加起來剛好', async () => {
        useTripStore().currencies.USD = { name: '美元', symbol: 'US$', rate: 0.0067 }
        const w = await open(lunch({ amount: 12.55, currency: 'USD' }))
        await click(w, '自訂')
        expect(shareValues(w)).toEqual([6.28, 6.27])
        await w.find('[data-test="share-小明"]').setValue(2.2)
        expect(shareValues(w)).toEqual([2.2, 10.35])
        await click(w, '儲存支出')
        expect(w.emitted('save')).toHaveLength(1)
    })
})

describe('記帳資料保護', () => {
    const used = (): Expense => ({ ...customExpense(), id: 'u1' })

    it('還有帳的旅伴不能刪；帳改掉後才能刪', () => {
        const store = useTripStore()
        store.expenses = [used()]
        store.removeTraveler('阿華')
        expect(store.travelers).toEqual(['小明', '阿華'])
        store.expenses = [{ ...used(), customShares: { 小明: 1200, 阿華: 0 } }]
        store.removeTraveler('阿華')
        expect(store.travelers).toEqual(['小明'])
    })

    it('正在改的那筆被旅伴刪掉：會提醒，不會默默不見', () => {
        const store = useTripStore()
        store.expenses = []
        store.updateExpense('u1', 0, used())
        expect(store.expenses).toEqual([])
        expect(useNotificationStore().notifications.some(n => n.message.includes('刪掉'))).toBe(true)
    })

    it('同一筆送兩次只記一次；鎖住時回報沒記進去', () => {
        const store = useTripStore()
        store.expenses = []
        expect([store.addExpenseRecord(used()), store.addExpenseRecord(used())]).toEqual([true, true])
        expect(store.expenses).toHaveLength(1)
        store.setLocalSettlement({ lockedAt: 'x', currency: 'JPY', transfers: [], paid: {} })
        expect(store.addExpenseRecord({ ...used(), id: 'u2' })).toBe(false)
    })

    it('結算後不能改匯率，轉帳的台幣金額才不會變', () => {
        const store = useTripStore(), before = store.currencies.TWD.rate
        store.setLocalSettlement({ lockedAt: 'x', currency: 'JPY', transfers: [], paid: {} })
        store.updateCurrencyRate('TWD', 0.5)
        expect(store.currencies.TWD.rate).toBe(before)
    })

    it('匯入有外幣記帳的檔案：匯率一起帶進來，100 美元不會變成 100 日圓', () => {
        const store = useTripStore()
        delete store.currencies.USD
        const usd = { ...used(), currency: 'USD', amount: 100, splitMethod: 'average' }
        store.importData(JSON.stringify({ expenses: [usd], currencies: { USD: { name: '美元', symbol: 'US$', rate: 0.0065 }, TWD: { name: 'x', symbol: 'x', rate: 9 } } }))
        expect(store.currencies.USD.rate).toBe(0.0065)
        expect(store.currencies.TWD.rate).not.toBe(9)
        // 舊的備份檔沒有匯率：用內建的約略值
        delete store.currencies.USD
        store.importData(JSON.stringify({ expenses: [usd] }))
        expect(store.currencies.USD.rate).toBeLessThan(0.1)
    })
})
