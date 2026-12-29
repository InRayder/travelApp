import { describe, expect, it } from 'vitest'
import type { Day, TransportPass } from '../stores/types'
import { expenseOf } from './moneyProposal'
import { applyChanges, viewChange, type ProposalChange } from './tripProposal'

const trip = () => ({
    startDate: '2027-01-04', backups: [], attractionGuides: {}, checklists: [],
    days: [{ dateStr: '1/4 (Mon)', events: [
        { id: 'a', title: '由布院', time: '10:00', location: '', category: 'fun', cost: 0, transports: [{ type: 'walk' }, { type: 'express', company: 'JR', line: '特急', cost: 5000 }] },
        { id: 'b', title: '別府', time: '15:00', location: '', category: 'fun', cost: 0, currency: 'TWD', transports: [{ type: 'public', line: '巴士' }] },
    ] }] as Day[],
    passes: [] as TransportPass[], settings: { currency: 'JPY' }, currencies: { JPY: { name: '', symbol: '¥', rate: 1 }, TWD: { name: '', symbol: 'NT$', rate: 0.2 } },
    expenses: [{ id: 'x', title: '一蘭', amount: 1980, currency: 'JPY', category: 'food', date: '1/4', payer: 'u1', split: [] }], nameOf: (id: string) => ({ u1: 'Amy' })[id] || id,
})
const at = { day: 0, id: 'a', title: '由布院', time: '10:00', n: 1, leg: 'JR 特急' }, bus = { day: 0, id: 'b', title: '別府', time: '15:00', n: 0, leg: '巴士' }
const source = 'https://www.jrkyushu.co.jp/pass'
const fare = (n: number, more = {}): ProposalChange => ({ type: 'fare', at: { ...at, ...more }, set: { fare: n, currency: 'JPY', source } })
const pass = (use = [at], more = {}): ProposalChange => ({ type: 'pass', use, set: { name: '北九州 3 日', price: 12000, currency: 'JPY', days: 3, covers: 'JR 九州', source, checkedAt: '2027-01-01', ...more } })
const bill = (more = {}): any => ({ type: 'expense', set: { title: '拉麵', amount: 1000, currency: 'JPY', category: 'food', date: '1/4', ...more } })

describe('記帳', () => {
    it('列出金額、誰付、怎麼分；那天有一樣金額的先提醒', () => {
        expect(viewChange(trip(), bill({ payer: 'u1' }))).toMatchObject({ type: 'add', state: 'ok', about: 'expense', lines: [{ to: '¥1,000' }, { to: '美食' }, { to: 'Amy' }, { to: '大家平分' }] })
        expect(viewChange(trip(), bill({ amount: 1980 })).state).toBe('changed')
        expect(viewChange(trip(), bill({ amount: 1980, date: '1/5' })).state).toBe('ok')
        expect(viewChange(trip(), bill({ amount: 1980, currency: 'TWD' })).state).toBe('ok')
    })
    it('沒寫誰付的用選的；只算自己的不跟大家分；退稅只有日本的日圓才標', () => {
        const ctx = { payer: 'u1', travelers: ['u1', 'u2'], japan: true }
        expect(expenseOf(bill(), ctx)).toMatchObject({ payer: 'u1', involved: ['u1', 'u2'], splitMethod: 'average' })
        expect(expenseOf(bill({ payer: 'u2', onlyPayer: true, taxFree: true }), ctx)).toMatchObject({ payer: 'u2', involved: ['u2'], refund: { by: 'u2' } })
        expect(expenseOf(bill({ taxFree: true, currency: 'TWD' }), ctx).refund).toBeUndefined()
    })
})

describe('票價', () => {
    it('換成那一站的幣別；原本的行程不動', () => {
        const t = trip(), c: ProposalChange = { type: 'fare', at: bus, set: { fare: 1000, currency: 'JPY', source } }
        expect(viewChange(t, c)).toMatchObject({ state: 'ok', lines: [{ from: '', to: 'NT$200', web: source }] })
        const next = applyChanges(t, [c, fare(5200)])
        expect(next.days[0].events.map(e => e.transports![e.transports!.length - 1])).toMatchObject([{ cost: 5200, fareAi: true }, { cost: 200 }])
        expect(t.days).toEqual(trip().days)
    })
    it('一樣的、那段不見了、換了車都認得出來', () => {
        expect(viewChange(trip(), fare(5000)).state).toBe('same')
        expect(viewChange(trip(), fare(1, { n: 5 })).state).toBe('missing')
        expect(viewChange(trip(), fare(1, { leg: 'JR 普通' })).state).toBe('changed')
    })
})

describe('票券', () => {
    it('新的加上去，用它搭的那段變成票券包含；再提一次就是一樣', () => {
        const next = applyChanges(trip(), [pass()]), { id } = next.passes[0]
        expect(next.passes).toMatchObject([{ name: '北九州 3 日', price: 12000, imageUrl: '' }])
        expect(next.days[0].events[0].transports![1]).toMatchObject({ passId: id, cost: 0, fare: 5000 })
        expect(viewChange({ ...trip(), ...next }, pass())).toMatchObject({ type: 'update', state: 'same' })
    })
    it('同名的換內容，照片和編號留著；本來沒填票價的，綁好的那段一起改', () => {
        const t = trip()
        t.passes = [{ id: 'p', name: '北九州 3 日', imageUrl: 'data:x', flexible: true }]
        t.days[0].events[0].transports![1].passId = 'p'
        const next = applyChanges(t, [pass([])])
        expect(next.passes).toEqual([expect.objectContaining({ id: 'p', imageUrl: 'data:x', price: 12000 })])
        expect(next.passes[0].flexible).toBeUndefined()
        expect(next.days[0].events[0].transports![1]).toMatchObject({ cost: 0, fare: 5000 })
        expect(t.passes[0].price).toBeUndefined()
    })
})
