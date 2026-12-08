import { describe, it, expect } from 'vitest'
import { cleanPayment, samePayment } from '../payment'

describe('收款帳號整理', () => {
    it('去掉空白欄位，全空回 null', () => {
        expect(cleanPayment({ bank: ' 822 ', account: '', note: '  ' })).toEqual({ bank: '822' })
        expect(cleanPayment({ bank: '', account: '' })).toBeNull()
        expect(cleanPayment(null)).toBeNull()
    })
    it('丟掉未知欄位、限制長度', () => {
        const out = cleanPayment({ bank: '822', evil: 'x', payLink: 'https://' + 'a'.repeat(400) } as never)
        expect(out).not.toHaveProperty('evil')
        expect(out!.payLink!.length).toBe(300)
    })
    it('比較時忽略空白與空欄位', () => {
        expect(samePayment({ bank: '822 ', account: '1' }, { bank: '822', account: '1', note: '' })).toBe(true)
        expect(samePayment(null, { bank: '' })).toBe(true)
        expect(samePayment({ bank: '822' }, { bank: '812' })).toBe(false)
    })
})
