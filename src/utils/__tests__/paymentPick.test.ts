import { describe, it, expect } from 'vitest'
import { toAccountList, pickAccount, accountLabel, sameAccountList } from '../payment'

describe('多組收款帳號', () => {
    it('舊資料單一帳號轉成清單，最多 5 組', () => {
        expect(toAccountList({ bank: '822', account: '1' })).toEqual([{ bank: '822', account: '1' }])
        expect(toAccountList(Array.from({ length: 7 }, (_, i) => ({ account: String(i) })))).toHaveLength(5)
        expect(toAccountList([{ bank: '' }, { bank: '700' }])).toEqual([{ bank: '700' }])
    })
    it('預設選跟付款人同一家銀行的帳號', () => {
        const to = [{ bank: '822 中國信託', account: '1' }, { bank: '700 郵局', account: '2' }]
        expect(pickAccount(to, [{ bank: '700', account: '9' }])).toEqual({ index: 1, sameBank: true })
        expect(pickAccount(to, [{ bank: '013', account: '9' }])).toEqual({ index: 0, sameBank: false })
        expect(pickAccount(to, [])).toEqual({ index: 0, sameBank: false })
    })
    it('標籤顯示銀行與帳號後 4 碼', () => {
        expect(accountLabel({ bank: '822', account: '1234-5678' })).toBe('822 …5678')
        expect(accountLabel({ payLink: 'https://x' })).toBe('付款連結')
    })
    it('比較清單', () => {
        expect(sameAccountList([{ bank: '822 ' }], [{ bank: '822' }])).toBe(true)
        expect(sameAccountList([{ bank: '822' }], [{ bank: '822' }, { bank: '700' }])).toBe(false)
    })
})
