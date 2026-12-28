/** 大量隨機帳目對帳：用另一種算法（每筆直接記「誰欠誰」）核對結算結果 */
import { describe, expect, it } from 'vitest'
import type { Expense } from '../../stores/types'
import { calculateSettlement, expensesInCurrency, moneyDecimals, moneyText, roundMoney } from '../settlementUtil'

const RATES: Record<string, number> = { JPY: 1, TWD: 0.2047, USD: 0.0067, EUR: 0.0058, KRW: 9.3 }
const currencies = Object.fromEntries(Object.entries(RATES).map(([k, rate]) => [k, { name: k, symbol: k, rate }]))

/** 固定種子的亂數，失敗時重跑得出一樣的帳 */
function random(seed: number) {
    let s = seed
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}

function randomTrip(seed: number) {
    const r = random(seed), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
    const people = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, int(2, 6))
    const expenses: Expense[] = Array.from({ length: int(1, 40) }, (_, i) => {
        const currency = Object.keys(RATES)[int(0, 4)], unit = 10 ** moneyDecimals(currency)
        const cents = int(1, 80_000) * (r() < 0.05 ? -1 : 1)
        const involved = people.filter(() => r() < 0.6)
        const e: Expense = { id: String(i), title: 'x', amount: cents / unit, currency, category: 'food', date: '1/4', payer: people[int(0, people.length - 1)], split: [], splitMethod: 'average', involved: involved.length ? involved : [people[0]] }
        if (r() < 0.4) {
            let left = cents
            const shares: Record<string, number> = {}
            people.forEach((p, k) => { const v = k === people.length - 1 ? left : Math.trunc(left * r()); shares[p] = v / unit; left -= v })
            Object.assign(e, { splitMethod: 'custom', customShares: shares })
        }
        return e
    })
    return { people, expenses }
}

/** 核對用：先算每人「付了多少」和「該付多少」，不經過 App 的換算 */
function expected(people: string[], expenses: Expense[], base: string) {
    return Object.fromEntries(people.map(p => {
        const inBase = (n: number, c: string) => n * RATES[base] / RATES[c]
        const paid = expenses.filter(e => e.payer === p).reduce((s, e) => s + inBase(e.amount, e.currency), 0)
        const owes = expenses.reduce((s, e) => s + inBase(e.splitMethod === 'custom' ? e.customShares![p] || 0 : e.involved!.includes(p) ? e.amount / e.involved!.length : 0, e.currency), 0)
        return [p, paid - owes]
    }))
}

describe('結算稽核', () => {
    it.each(['JPY', 'TWD', 'USD'])('%s：1,000 趟隨機帳目，轉完每個人都剛好結清', base => {
        const cent = 1 / 10 ** moneyDecimals(base)
        for (let seed = 1; seed <= 1000; seed++) {
            const { people, expenses } = randomTrip(seed)
            const { balances, transfers } = calculateSettlement(expensesInCurrency(expenses, base, currencies), people, base)
            const want = expected(people, expenses, base)
            for (const p of people) expect(balances[p], `第 ${seed} 趟 ${p}`).toBeCloseTo(want[p], 4)
            const after = { ...want }
            for (const t of transfers) {
                expect(t.amount).toBeGreaterThan(0)
                expect(t.from).not.toBe(t.to)
                expect(roundMoney(t.amount, base)).toBe(t.amount)
                after[t.from] += t.amount
                after[t.to] -= t.amount
            }
            expect(transfers.length).toBeLessThan(people.length)
            // 除不盡的尾數最多差一塊，加上不特地轉的一塊，每人各一次
            for (const p of people) expect(Math.abs(after[p]), `第 ${seed} 趟 ${p} 轉完`).toBeLessThan(cent * people.length + 1e-6)
        }
    })

    it('有一筆沒寫分給誰，不會害別人的還款轉錯人', () => {
        const e = (o: Partial<Expense>) => ({ id: '1', title: 'x', currency: 'JPY', category: 'food', date: '', split: [], splitMethod: 'average', ...o }) as Expense
        const r = calculateSettlement([e({ payer: 'A', amount: 900, involved: [] }), e({ payer: 'C', amount: 1000, involved: ['B', 'C'] })], ['A', 'B', 'C'])
        expect(r.transfers).toEqual([{ from: 'B', to: 'C', amount: 500 }])
        // 匯入的檔案只寫 split
        expect(calculateSettlement([e({ payer: 'A', amount: 900, splitMethod: undefined, split: ['A', 'B', 'C'] })], ['A', 'B', 'C']).balances).toEqual({ A: 600, B: -300, C: -300 })
        // 自訂分攤加起來不夠：差額算付款人的
        expect(calculateSettlement([e({ payer: 'A', amount: 1000, splitMethod: 'custom', customShares: { B: 300 } })], ['A', 'B']).balances).toEqual({ A: 300, B: -300 })
        // 金額是空白的舊資料
        expect(calculateSettlement([e({ payer: 'A', amount: '' as unknown as number, involved: ['A', 'B'] })], ['A', 'B']).balances).toEqual({ A: 0, B: 0 })
    })

    it('有小數的幣別算到分，沒有小數的算到整數', () => {
        const usd = { id: '1', title: 'x', amount: 25.5, currency: 'USD', category: 'food', date: '', payer: 'A', split: [], splitMethod: 'average', involved: ['A', 'B'] } as Expense
        expect(calculateSettlement([usd], ['A', 'B'], 'USD').transfers).toEqual([{ from: 'B', to: 'A', amount: 12.75 }])
        expect([moneyText(12.5, 'USD'), moneyText(1200, 'USD'), moneyText(1234.6, 'JPY'), moneyText(Number.NaN, 'JPY')]).toEqual(['12.50', '1,200', '1,235', '0'])
    })
})
