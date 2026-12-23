import { describe, expect, it } from 'vitest'
import { dealStops, parseCard, parseDeals } from '../dealAi'

const days = [
    { dateStr: '1/4', events: [{ id: 'f', title: '機場', location: '', category: 'flight', time: '08:00', cost: 0 }, { id: 'a', title: '運河城', location: '博多', category: 'shop', time: '10:00', cost: 0 }] },
    { dateStr: '1/5', events: [{ id: 'b', title: '小倉城', location: '', category: 'fun', time: '10:00', cost: 0 }] },
] as any

describe('AI 找優惠', () => {
    const stops = dealStops(days, ['2027-01-04', '2027-01-05'])
    it('航班、住宿不找', () => expect(stops.map(s => s.id)).toEqual(['a', 'b']))
    it('沒來源、去的那天過期、重複、站不存在的不列', () => {
        const ok = { stop: 0, name: '5% OFF', terms: '出示護照', until: '2027-01-04', code: '', official: 'https://canalcity.co.jp/', source: 'https://blog.example/', quote: '5% OFF  クーポン' }
        const got = parseDeals({ deals: [ok, ok, { ...ok, name: '過期', until: '2027-01-03' }, { ...ok, name: '沒來源', official: '', source: '' }, { ...ok, stop: 9, name: '沒這站' }, { ...ok, stop: 1, name: '門票', code: 'ABC', until: '', official: '', quote: '' }] }, stops, '2026-12-23')
        expect(got).toEqual([
            { stopId: 'a', discount: { name: '5% OFF', url: 'https://canalcity.co.jp/', terms: '出示護照', until: '2027-01-04', official: true, checkedAt: '2026-12-23' }, quote: '5% OFF クーポン', reference: 'https://blog.example/' },
            { stopId: 'b', discount: { name: '門票', url: 'https://blog.example/', terms: '出示護照', code: 'ABC', checkedAt: '2026-12-23' } },
        ])
        expect(parseDeals(null, stops)).toEqual([])
    })
})

describe('AI 查卡', () => {
    it('查不到回 null，查到的不帶 id 和名稱', () => {
        expect(parseCard({ found: false, rate: 3 })).toBeNull()
        expect(parseCard({ found: true, rate: 0, bonusRate: 0 })).toBeNull()
        expect(parseCard({ found: true, rate: 3, bonusRate: 0, fee: 1.5, cap: 500, until: '2026-12-31', note: '要登錄', official: '', source: 'https://blog.example/', quote: '海外 3%' }))
            .toEqual({ card: { rate: 3, fee: 1.5, cap: 500, until: '2026-12-31', note: '要登錄' }, quote: '海外 3%', reference: 'https://blog.example/' })
    })
})
