import { describe, expect, it } from 'vitest'
import { mergeExpense } from '../expenseMerge'

const base = { id: 'x', title: '拉麵', amount: 1000, currency: 'JPY', category: 'food', date: '1/4', payer: 'a', split: [], splitMethod: 'average', involved: ['a', 'b'] }
const merge = (mine: object, theirs: object, from: any = base) => mergeExpense(from, { ...base, ...mine } as any, { ...base, ...theirs } as any)

describe('合併同一筆帳', () => {
    it('改不同格：都留下', () => {
        const { doc, clash } = merge({ title: '一蘭', payer: 'b' }, { amount: 2000, date: '1/5' })
        expect(doc).toMatchObject({ title: '一蘭', payer: 'b', amount: 2000, date: '1/5' })
        expect(clash).toBeNull()
    })
    it('同一格改成一樣：不用問', () => expect(merge({ amount: 2 }, { amount: 2 }).clash).toBeNull())
    it('金額和幣別一起看，不會湊出沒人填過的「100 美元」', () => {
        const { doc, clash } = merge({ currency: 'USD', amount: 10 }, { amount: 2000 })
        expect(doc).toMatchObject({ currency: 'JPY', amount: 2000 })
        expect(clash).toMatchObject({ currency: 'USD', amount: 10 })
    })
    it('打開表單補上的 0 元、勾選順序不同，不算改過', () => {
        const { doc, clash } = merge({ customShares: { a: 0, b: 0 }, involved: ['b', 'a'], title: '一蘭' }, { involved: ['a'] })
        expect(doc.involved).toEqual(['a'])
        expect(clash).toBeNull()
    })
    it('一人改金額、一人改自訂分攤：加不起來就整組問', () => {
        const { doc, clash } = merge({ amount: 2000 }, { splitMethod: 'custom', customShares: { a: 400, b: 600 } })
        expect(doc).toMatchObject({ amount: 1000, customShares: { a: 400, b: 600 } })
        expect(clash).toMatchObject({ amount: 2000, splitMethod: 'average' })
    })
    it('不知道原本的樣子：不一樣的都問，不自己猜', () => {
        const { doc, clash } = merge({ amount: 1 }, { amount: 2 }, undefined)
        expect(doc.amount).toBe(2)
        expect(clash).toMatchObject({ amount: 1 })
        expect(clash).not.toHaveProperty('title')
    })
    it('我拿掉退稅、旅伴改了護照：留旅伴的，也記得我拿掉過', () => {
        const from = { ...base, refund: { by: 'a' } }
        const { doc, clash } = mergeExpense<any>(from, base, { ...base, refund: { by: 'b' } })
        expect(doc.refund).toEqual({ by: 'b' })
        expect(clash).toEqual({ refund: null })
    })
})
