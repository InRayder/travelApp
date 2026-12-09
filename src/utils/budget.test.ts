import { describe, expect, it } from 'vitest'
import { budgetStatus, crossedBudget, hasBudget, suggestFromItinerary } from './budget'
import type { Currency, Day, Expense } from '../stores/types'

const cur: Record<string, Currency> = {
    JPY: { name: '日圓', symbol: '¥', rate: 1 },
    TWD: { name: '台幣', symbol: 'NT$', rate: 0.2 },
}
const exp = (amount: number, category: string, extra: Partial<Expense> = {}) =>
    ({ id: Math.random().toString(), amount, category, currency: 'JPY', payer: 'a', involved: ['a'], splitMethod: 'average', date: '2027-01-04', item: 'x', ...extra }) as Expense

describe('budget', () => {
    it('hasBudget 要有正數才算設定', () => {
        expect(hasBudget(undefined)).toBe(false)
        expect(hasBudget({ currency: 'JPY', categories: { food: 0 } })).toBe(false)
        expect(hasBudget({ currency: 'JPY', total: 1000 })).toBe(true)
        expect(hasBudget({ currency: 'JPY', categories: { food: 10 } })).toBe(true)
    })

    it('算出已花、剩餘、超支，結算轉帳不算花費', () => {
        const s = budgetStatus({ currency: 'JPY', total: 10000, categories: { food: 3000 } }, [
            exp(2000, 'food'), exp(1500, 'food'), exp(4000, 'shopping'),
            exp(9999, 'settlement', { kind: 'settlement' } as Partial<Expense>),
        ], 'JPY', cur)
        expect(s.total).toMatchObject({ budget: 10000, spent: 7500, remaining: 2500, over: false })
        expect(s.categories[0]).toMatchObject({ id: 'food', spent: 3500, over: true })
    })

    it('沒填總預算時用各類加總', () => {
        const s = budgetStatus({ currency: 'JPY', categories: { food: 3000, transport: 2000 } }, [], 'JPY', cur)
        expect(s.total?.budget).toBe(5000)
    })

    it('預算幣別和目前預設幣別不同時會換算', () => {
        const s = budgetStatus({ currency: 'JPY', total: 10000 }, [exp(1000, 'food')], 'TWD', cur)
        expect(s.total?.budget).toBeCloseTo(s.total!.spent * 10)
    })

    it('near 在 85% 以上未超支', () => {
        const s = budgetStatus({ currency: 'JPY', total: 1000 }, [exp(900, 'food')], 'JPY', cur)
        expect(s.total?.near).toBe(true)
    })

    it('crossedBudget 只在剛超過時回報，先看類別再看總額', () => {
        const b = { currency: 'JPY', total: 10000, categories: { food: 3000 } }
        const before = budgetStatus(b, [exp(2500, 'food')], 'JPY', cur)
        const after = budgetStatus(b, [exp(2500, 'food'), exp(1000, 'food')], 'JPY', cur)
        expect(crossedBudget(before, after, 'food')).toEqual({ id: 'food', over: 500 })
        const after2 = budgetStatus(b, [exp(2500, 'food'), exp(1000, 'food'), exp(100, 'food')], 'JPY', cur)
        expect(crossedBudget(after, after2, 'food')).toBeNull()
        const big = budgetStatus(b, [exp(2500, 'food'), exp(8000, 'shopping')], 'JPY', cur)
        expect(crossedBudget(before, big, 'shopping')).toEqual({ id: 'total', over: 500 })
    })

    it('行程預估：每站費用 × 人數，進位到百', () => {
        const days = [{ events: [{ category: 'food', cost: 1234 }, { category: 'transport', cost: 0 }] }, { events: [{ category: 'food', cost: 1000 }] }] as unknown as Day[]
        expect(suggestFromItinerary(days, 3, 'JPY', cur)).toEqual({ food: 6800 })
    })
})
