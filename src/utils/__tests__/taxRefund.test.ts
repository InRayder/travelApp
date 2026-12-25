import { describe, it, expect } from 'vitest'
import { expenseIso, mergeMarks, refundDeadline, refundPeople, taxIn, underMinimum } from '../taxRefund'
import type { Day, Expense } from '../../stores/types'

const ex = (id: string, title: string, amount: number, o: Partial<Expense> = {}) =>
    ({ id, title, amount, currency: 'JPY', category: 'shop', date: '1/3', payer: 'a', split: [], refund: { by: 'a' }, ...o }) as Expense
const days = [{ dateStr: '1/3 (日)', events: [] }, { dateStr: '1/4 (一)', events: [] }] as unknown as Day[]

describe('日本退稅', () => {
    it('從含稅價推回稅額：一般 10%，食品 8%', () => {
        expect(taxIn({ amount: 11000, category: 'shop' })).toBe(1000)
        expect(taxIn({ amount: 10800, category: 'food' })).toBe(800)
    })
    it('未稅滿 5,000：剛好 5,500 含稅可以，5,499 不行；食品 5,400', () => {
        expect(underMinimum(ex('1', 'A', 5500), [])).toBe(false)
        expect(underMinimum(ex('1', 'A', 5499), [])).toBe(true)
        expect(underMinimum(ex('1', 'A', 5400, { category: 'food' }), [])).toBe(false)
    })
    it('同一家店、同一天、同一本護照的才加起來；正在編輯的那筆不重複算', () => {
        const a = ex('1', '松本清', 3000), b = ex('2', '松本清 ', 3000)
        expect(underMinimum(a, [a, b])).toBe(false)
        expect(underMinimum(a, [a])).toBe(true)
        expect(underMinimum(a, [a, { ...b, date: '1/4' }])).toBe(true)
        expect(underMinimum(a, [a, { ...b, refund: { by: 'b' } }])).toBe(true)
        expect(underMinimum(a, [a, { ...b, refund: undefined }])).toBe(true)
    })
    it('照護照分人，算還沒辦、等退款、收到了；沒勾的和不是日圓的不算', () => {
        const list = [ex('1', 'A', 11000), ex('2', 'B', 11000, { date: '1/4' }), ex('3', 'C', 11000), ex('4', 'D', 22000, { refund: { by: 'b' } }),
            ex('5', 'E', 1, { refund: undefined }), ex('6', 'F', 9000, { currency: 'TWD' })]
        const [a, b] = refundPeople(list, { 1: { ok: '2027-01-08', at: 'x' }, 3: { ok: '2027-01-08', got: 900, at: 'x' } }, days, '2027-01-03')
        expect(a).toMatchObject({ who: 'a', todo: 1, waiting: 1, done: 1, tax: 3000, got: 900 })
        expect(a.rows.map(r => r.exp.id)).toEqual(['1', '3', '2'])
        expect(b).toMatchObject({ who: 'b', todo: 1, tax: 2000 })
    })
    it('日期和 90 天期限', () => {
        expect(expenseIso('1/4', days, '2027-01-03')).toBe('2027-01-04')
        expect(expenseIso('', days, '2027-01-03')).toBe('')
        expect(refundDeadline('2027-01-04')).toBe('2027-04-04')
    })
    it('兩台裝置合併留比較晚改的', () => {
        expect(mergeMarks({ 1: { ok: 'x', at: '1' }, 2: { at: '5' } }, { 1: { got: 5, at: '2' }, 2: { ok: 'y', at: '3' } })).toEqual({ 1: { got: 5, at: '2' }, 2: { at: '5' } })
    })
})
