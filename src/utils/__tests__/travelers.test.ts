import { describe, it, expect } from 'vitest'
import { migrateTravelers, ownerSelfId, resolveTravelerId, travelerIdFor, travelerList, isLegacyTravelers } from '../travelers'
import type { Expense } from '../../stores/types'

const exp = (payer: string, split: string[]): Expense => ({
    id: 'e', title: 'x', amount: 100, currency: 'JPY', category: 'food', date: '', payer, split, involved: [...split], splitMethod: 'average'
} as Expense)

describe('travelers utils', () => {
    it('同一個名字在不同裝置算出一樣的 ID', () => {
        expect(travelerIdFor('小明')).toBe(travelerIdFor('小明'))
        expect(travelerIdFor('小明')).not.toBe(travelerIdFor('阿華'))
        expect(travelerIdFor('小明')).toMatch(/^t[0-9a-f]{8}$/)
    })

    it('舊資料判斷與名單', () => {
        expect(isLegacyTravelers(undefined)).toBe(true)
        expect(isLegacyTravelers({})).toBe(true)
        expect(isLegacyTravelers({ t1: 'A' })).toBe(false)
        expect(travelerList(['t1', 'x'], { t1: 'A' })).toEqual([{ id: 't1', name: 'A' }, { id: 'x', name: 'x' }])
    })

    it('名字、ID、舊名字算出的 ID 都能對回同一位', () => {
        const ming = travelerIdFor('小明')
        const names = { [ming]: '明明' }
        expect(resolveTravelerId(ming, [ming], names)).toBe(ming)
        expect(resolveTravelerId('明明', [ming], names)).toBe(ming)
        // 改名前別台舊版寫進來的舊名字
        expect(resolveTravelerId('小明', [ming], names)).toBe(ming)
        expect(resolveTravelerId('路人', [ming], names)).toBe('路人')
    })

    it('轉換後再轉一次不會變', () => {
        const first = migrateTravelers({ travelers: ['A', 'B'], expenses: [exp('A', ['A', 'B'])], paymentAccounts: { B: { bank: '822', account: '1' } } })
        expect(first.changed).toBe(true)
        const again = migrateTravelers(first)
        expect(again.changed).toBe(false)
        expect(again.expenses).toBe(first.expenses)
    })

    it('ID 格式的行程裡混進名字（舊版 App 寫的）也會對回 ID', () => {
        const a = travelerIdFor('A')
        const r = migrateTravelers({ travelers: [a], travelerNames: { [a]: 'A' }, expenses: [exp('A', ['A'])] })
        expect(r.changed).toBe(true)
        expect(r.expenses[0].payer).toBe(a)
    })

    it('名單上的「我」是擁有者：別人認領、擁有者選了別位就不算', () => {
        const list = [{ id: 't1', name: '我' }, { id: 't2', name: '小華' }]
        const m = (role: string, traveler = '') => ({ role, traveler })
        expect(ownerSelfId(list, [m('owner'), m('member', 't2')])).toBe('t1')
        expect(ownerSelfId(list, [m('owner', 't1')])).toBe('t1')
        expect(ownerSelfId(list, [m('owner', 't2')])).toBe('')
        expect(ownerSelfId(list, [m('owner'), m('member', 't1')])).toBe('')
        expect(ownerSelfId([list[1]], [m('owner')])).toBe('')
    })
})
