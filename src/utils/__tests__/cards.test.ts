import { describe, expect, it } from 'vitest'
import type { Expense } from '../../stores/types'
import { cashbackByCard, cleanCard, cleanCards, isExpired, netRate, rankCards, sumCashback, type MyCard } from '../cards'
import { cleanDiscount, webUrl } from '../discounts'

const cur = { JPY: { symbol: '¥', rate: 1, name: '日圓' }, TWD: { symbol: 'NT$', rate: 0.2, name: '台幣' } } as any
const a: MyCard = { id: 'a', name: 'A', rate: 3, fee: 1.5, bonusRate: 8, cap: 500 }
const b: MyCard = { id: 'b', name: 'B', rate: 2.5, fee: 0 }
const exp = (o: Partial<Expense>): Expense => ({ id: 'x', title: '', amount: 10000, currency: 'JPY', category: 'food', date: '', payer: '', split: [], ...o })

describe('我的信用卡', () => {
    it('實拿＝回饋扣手續費；過期的排後面', () => {
        expect(netRate(a)).toBe(1.5)
        expect(netRate(a, true)).toBe(6.5)
        expect(netRate(b, true)).toBe(2.5)
        expect(rankCards([a, b], '2027-01-08').map(c => c.id)).toEqual(['b', 'a'])
        expect(rankCards([a, { ...b, until: '2026-12-31' }], '2027-01-08').map(c => c.id)).toEqual(['a', 'b'])
        expect(isExpired({ until: '2027-01-08' }, '2027-01-08')).toBe(false)
    })
    it('只算外幣、自己的卡；加碼與上限', () => {
        // 10,000 日圓 = 2,000 台幣：一般 60，加碼 160
        const r = cashbackByCard([exp({ card: 'a' }), exp({ card: 'a', cardBonus: true }), exp({ card: 'a', currency: 'TWD' }), exp({ card: '別人' }), exp({})], [a, b], cur)
        expect(Object.keys(r)).toEqual(['a'])
        expect(r.a).toMatchObject({ spend: 4000, fee: 60, capped: false })
        expect(r.a.reward).toBeCloseTo(220)
        const big = cashbackByCard([exp({ card: 'a', amount: 200000, cardBonus: true })], [a], cur)
        // 40,000 台幣：一般 3% = 1,200 不限，加碼 5% = 2,000 只給 500
        expect(big.a).toMatchObject({ reward: 1700, fee: 600, net: 1100, capped: true })
        const noBonus = cashbackByCard([exp({ card: 'n', amount: 200000 })], [{ id: 'n', name: 'N', rate: 3, fee: 1.5, cap: 500 }], cur)
        expect(noBonus.n).toMatchObject({ reward: 500, net: -100, capped: true })
        expect(sumCashback({})).toBeNull()
        expect(cashbackByCard([exp({ card: 'a' })], [a], { JPY: cur.JPY })).toEqual({})
    })
    it('整理欄位：手續費預設 1.5、丟掉多的欄位、最多 8 張', () => {
        expect(cleanCard({ id: '1', name: ' X ', rate: '3', number: '4111', source: 'javascript:1', until: '明年' })).toEqual({ id: '1', name: 'X', rate: 3, fee: 1.5 })
        expect(cleanCard({ id: '1', name: 'X', rate: 3, fee: 0 })!.fee).toBe(0)
        expect(cleanCard({ id: '1', name: '' })).toBeNull()
        expect(cleanCards(Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: 'x', rate: 1 })))).toHaveLength(8)
    })
})

describe('優惠整理', () => {
    it('空白欄位不留，危險連結不給點', () => {
        expect(cleanDiscount({ name: '95 折', url: '', terms: ' ', code: 'ABC', until: '2027-13-01' })).toEqual({ name: '95 折', url: '', code: 'ABC' })
        expect(cleanDiscount({ name: ' ', url: 'https://a.jp' })).toBeNull()
        expect(webUrl('javascript:alert(1)')).toBe('')
        expect(webUrl('http://a.jp')).toBe('http://a.jp/')
    })
})
