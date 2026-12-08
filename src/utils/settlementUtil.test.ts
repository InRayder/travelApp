import { describe, it, expect } from 'vitest'
import type { Expense } from '../stores/types'
import { calculateSettlement } from './settlementUtil'

let seq = 0
const makeExpense = (overrides: Partial<Expense>): Expense => ({
    id: `x${++seq}`,
    title: '支出',
    amount: 0,
    currency: 'JPY',
    category: 'food',
    date: '2026-01-01',
    payer: '我',
    split: [],
    ...overrides
})

/** 依建議轉帳執行後，每個人的餘額應接近 0（容許四捨五入誤差） */
const applyTransfers = (result: ReturnType<typeof calculateSettlement>) => {
    const after = { ...result.balances }
    result.transfers.forEach(t => {
        after[t.from] += t.amount
        after[t.to] -= t.amount
    })
    return after
}

describe('calculateSettlement', () => {
    it('沒有支出時每人餘額為 0 且不需轉帳', () => {
        expect(calculateSettlement([], ['A', 'B'])).toEqual({
            balances: { A: 0, B: 0 },
            transfers: []
        })
    })

    it('平均分攤：一人付款，另一人應付一半', () => {
        const result = calculateSettlement(
            [makeExpense({ payer: 'A', amount: 1000, splitMethod: 'average', involved: ['A', 'B'] })],
            ['A', 'B']
        )
        expect(result.balances).toEqual({ A: 500, B: -500 })
        expect(result.transfers).toEqual([{ from: 'B', to: 'A', amount: 500 }])
    })

    it('平均分攤但 involved 為空時，只記付款人', () => {
        const result = calculateSettlement(
            [makeExpense({ payer: 'A', amount: 900, splitMethod: 'average', involved: [] })],
            ['A', 'B']
        )
        expect(result.balances).toEqual({ A: 900, B: 0 })
    })

    it('自訂分攤依 customShares 扣除', () => {
        const result = calculateSettlement(
            [makeExpense({ payer: 'A', amount: 1000, splitMethod: 'custom', customShares: { A: 200, B: 300, C: 500 } })],
            ['A', 'B', 'C']
        )
        expect(result.balances).toEqual({ A: 800, B: -300, C: -500 })
        expect(result.transfers).toEqual([
            { from: 'C', to: 'A', amount: 500 },
            { from: 'B', to: 'A', amount: 300 }
        ])
    })

    it('沒有 splitMethod 時走自訂分攤，沒有 customShares 則只記付款人', () => {
        const result = calculateSettlement([makeExpense({ payer: 'A', amount: 100 })], ['A'])
        expect(result.balances).toEqual({ A: 100 })
    })

    it('不在旅伴名單中的付款人或分攤者也會納入計算', () => {
        const result = calculateSettlement(
            [makeExpense({ payer: '路人', amount: 600, splitMethod: 'average', involved: ['A', '新朋友'] })],
            ['A']
        )
        expect(result.balances).toEqual({ A: -300, 路人: 600, 新朋友: -300 })
        expect(result.transfers).toHaveLength(2)
    })

    it('多筆支出互相抵銷後只需最少轉帳', () => {
        const result = calculateSettlement(
            [
                makeExpense({ payer: 'A', amount: 300, splitMethod: 'average', involved: ['A', 'B', 'C'] }),
                makeExpense({ payer: 'B', amount: 300, splitMethod: 'average', involved: ['A', 'B', 'C'] }),
                makeExpense({ payer: 'C', amount: 300, splitMethod: 'average', involved: ['A', 'B', 'C'] })
            ],
            ['A', 'B', 'C']
        )
        expect(result.transfers).toEqual([])
    })

    it('一位債務人分別轉給多位債權人', () => {
        const result = calculateSettlement(
            [
                makeExpense({ payer: 'A', amount: 600, splitMethod: 'custom', customShares: { C: 600 } }),
                makeExpense({ payer: 'B', amount: 400, splitMethod: 'custom', customShares: { C: 400 } })
            ],
            ['A', 'B', 'C']
        )
        expect(result.transfers).toEqual([
            { from: 'C', to: 'A', amount: 600 },
            { from: 'C', to: 'B', amount: 400 }
        ])
    })

    it('餘額絕對值小於等於 1 時視為已結清', () => {
        const result = calculateSettlement(
            [makeExpense({ payer: 'A', amount: 2, splitMethod: 'average', involved: ['A', 'B'] })],
            ['A', 'B']
        )
        expect(result.balances).toEqual({ A: 1, B: -1 })
        expect(result.transfers).toEqual([])
    })

    it('除不盡的金額轉帳時四捨五入，結清後誤差在 1 以內', () => {
        const result = calculateSettlement(
            [makeExpense({ payer: 'A', amount: 1000, splitMethod: 'average', involved: ['A', 'B', 'C'] })],
            ['A', 'B', 'C']
        )
        expect(result.transfers).toEqual([
            { from: 'B', to: 'A', amount: 333 },
            { from: 'C', to: 'A', amount: 333 }
        ])
        Object.values(applyTransfers(result)).forEach(v => expect(Math.abs(v)).toBeLessThan(1))
    })

    it('複雜情境下所有轉帳執行完後每人餘額都接近 0', () => {
        const people = ['A', 'B', 'C', 'D']
        const result = calculateSettlement(
            [
                makeExpense({ payer: 'A', amount: 12000, splitMethod: 'average', involved: people }),
                makeExpense({ payer: 'B', amount: 3500, splitMethod: 'average', involved: ['B', 'C'] }),
                makeExpense({ payer: 'D', amount: 8000, splitMethod: 'custom', customShares: { A: 1000, B: 2000, C: 3000, D: 2000 } }),
                makeExpense({ payer: 'C', amount: 777, splitMethod: 'average', involved: ['A', 'D'] })
            ],
            people
        )
        const sum = Object.values(result.balances).reduce((a, b) => a + b, 0)
        expect(sum).toBeCloseTo(0)
        Object.values(applyTransfers(result)).forEach(v => expect(Math.abs(v)).toBeLessThanOrEqual(1))
        expect(result.transfers.length).toBeLessThanOrEqual(people.length - 1)
    })
})

describe('expensesInCurrency', () => {
    const currencies = { JPY: { symbol: '¥', rate: 1, name: '日圓' }, TWD: { symbol: 'NT$', rate: 0.2, name: '台幣' } }
    it('台幣記帳換算成日圓後再結算，自訂分攤也一起換算', async () => {
        const { expensesInCurrency, calculateSettlement } = await import('./settlementUtil')
        const expenses = [
            { id: '1', title: '機票', amount: 10000, currency: 'TWD', category: 'flight', date: '', payer: 'A', split: [], splitMethod: 'average' as const, involved: ['A', 'B'] },
            { id: '2', title: '拉麵', amount: 2000, currency: 'JPY', category: 'food', date: '', payer: 'B', split: [], splitMethod: 'custom' as const, customShares: { A: 1000, B: 1000 } },
            { id: '3', title: '伴手禮', amount: 200, currency: 'TWD', category: 'shop', date: '', payer: 'B', split: [], splitMethod: 'custom' as const, customShares: { A: 200, B: 0 } },
        ]
        const inJpy = expensesInCurrency(expenses, 'JPY', currencies)
        expect(inJpy[0].amount).toBe(50000)
        expect(inJpy[1]).toBe(expenses[1])
        expect(inJpy[2].customShares).toEqual({ A: 1000, B: 0 })
        // A 付 50000、應付 25000+1000+1000 → B 要給 A 23000
        expect(calculateSettlement(inJpy, ['A', 'B']).transfers).toEqual([{ from: 'B', to: 'A', amount: 23000 }])
        expect(expenses[0].amount).toBe(10000)
    })
})

describe('結算還款紀錄', () => {
    it('標記已轉帳後兩人差額抵銷', async () => {
        const { buildSettlementExpense, calculateSettlement, spendingOnly, isSettlement } = await import('./settlementUtil')
        const exps = [{ id: 'a', title: '晚餐', amount: 1000, currency: 'JPY', category: 'food', date: '2027-01-04', payer: '我', split: [], splitMethod: 'average' as const, involved: ['我', '小明'] }]
        const before = calculateSettlement(exps, ['我', '小明'])
        expect(before.transfers).toEqual([{ from: '小明', to: '我', amount: 500 }])
        const paid = buildSettlementExpense(before.transfers[0], 'JPY', '2027-01-05')
        expect(isSettlement(paid)).toBe(true)
        const after = calculateSettlement([...exps, paid], ['我', '小明'])
        expect(after.transfers).toEqual([])
        expect(spendingOnly([...exps, paid])).toHaveLength(1)
    })
    it('轉帳文字包含帳號', async () => {
        const { transferText } = await import('./settlementUtil')
        expect(transferText({ from: 'A', to: 'B', amount: 100 }, '¥100', { bank: '822', account: '123' })).toBe('A → B：¥100\n銀行：822\n帳號：123')
    })
})
