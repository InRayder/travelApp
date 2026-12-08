import { describe, it, expect } from 'vitest'
import { bankCodeOf, buildTwqrTransfer, canBuildTwqr } from './twqr'

describe('TWQR 轉帳碼', () => {
    it('取出銀行代碼', () => {
        expect(bankCodeOf('822 中國信託')).toBe('822')
        expect(bankCodeOf('中國信託(822)')).toBe('822')
        expect(bankCodeOf('中國信託')).toBe('')
    })
    it('帶入銀行、16 位帳號、金額（單位 0.01 元）', () => {
        expect(buildTwqrTransfer('822 中國信託', '1234-5678-9012', 308)).toBe('TWQRP://822NTTransfer/158/02/V1?D1=30800&D5=822&D6=0000123456789012&D10=901')
    })
    it('沒有金額就不帶 D1', () => {
        expect(buildTwqrTransfer('012', '123456789', 0)).toBe('TWQRP://012NTTransfer/158/02/V1?D5=012&D6=0000000123456789&D10=901')
    })
    it('缺銀行代碼或帳號不能產生', () => {
        expect(canBuildTwqr('中國信託', '123456789')).toBe(false)
        expect(buildTwqrTransfer('822', 'abc')).toBe('')
    })
})
