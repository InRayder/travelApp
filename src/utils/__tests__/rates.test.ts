import { describe, expect, it } from 'vitest'
import { parseRates } from '../../services/rates'
import { isManualRate, rateDate, shouldAutoUpdate, withRates } from '../rates'

const cur = (twd: object = {}) => ({ TWD: { name: '台幣', symbol: 'NT$', rate: 0.22, ...twd }, JPY: { name: '日圓', symbol: '¥', rate: 1 } })
const ask = (o: object) => shouldAutoUpdate({ currencies: cur(), phase: 'before', settled: false, expenses: 0, ...o })

describe('什麼時候自動更新匯率', () => {
    it('出發前會更新，記過帳也一樣', () => { expect(ask({})).toBe(true); expect(ask({ expenses: 3 })).toBe(true) })
    it('出發後固定；還沒更新過、也還沒記帳才補一次', () => {
        expect(ask({ phase: 'during', currencies: cur({ at: '2027-01-03' }) })).toBe(false)
        expect(ask({ phase: 'during' })).toBe(true)
        expect(ask({ phase: 'during', expenses: 1 })).toBe(false)
        expect(ask({ phase: 'after' })).toBe(false)
    })
    it('自己填的、以前改過的、結算後都不動', () => {
        expect(ask({ currencies: cur({ manual: true }) })).toBe(false)
        expect(ask({ currencies: cur({ rate: 0.205 }) })).toBe(false)
        expect(ask({ settled: true })).toBe(false)
    })
})
describe('換上新匯率', () => {
    it('日圓永遠是 1，沒查到的幣別留原本的', () => {
        const c = { ...cur({ manual: true }), KRW: { name: '韓元', symbol: '₩', rate: 9.3 } }
        const n = withRates(c, '2026-12-25', { TWD: 0.2012, JPY: 5 })!
        expect(n.TWD).toEqual({ name: '台幣', symbol: 'NT$', rate: 0.2012, at: '2026-12-25' })
        expect([n.JPY.rate, n.KRW.rate]).toEqual([1, 9.3])
        expect(isManualRate(n)).toBe(false)
        expect(rateDate(n)).toBe('2026-12-25')
        expect(withRates(n, '2026-12-25', { TWD: 0.2012 })).toBeNull()
    })
})
describe('讀 Frankfurter 的回應', () => {
    it('只收日圓為基準、數字正常的', () => {
        const row = (quote: string, rate: unknown, base = 'JPY') => ({ date: '2026-12-25', base, quote, rate })
        expect(parseRates([row('JPY', 1), row('TWD', 0.2012), row('KRW', 'x'), row('USD', 1, 'EUR')])).toEqual({ date: '2026-12-25', rates: { JPY: 1, TWD: 0.2012 } })
        expect(parseRates([row('KRW', 8.2)])).toBeNull()
        expect(parseRates({ message: 'busy' })).toBeNull()
    })
})
