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
