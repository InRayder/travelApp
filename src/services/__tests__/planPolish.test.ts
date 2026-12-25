import { describe, expect, it } from 'vitest'
import { normalizePolish, polishPrompt, polishSchema, type PolishInput } from '../planPolish'

const input = (o: Partial<PolishInput> = {}): PolishInput => ({
    place: '福岡', scopes: ['food', 'points', 'tips'],
    meals: [{ id: 'lunch@a', day: '3/13', meal: '午餐', time: '11:30', near: '櫛田神社' }],
    stops: [{ id: 'a', day: '3/13', name: '櫛田神社', time: '10:00' }], ...o,
})

describe('AI 補細節', () => {
    it('只問勾選的種類', () => {
        expect(Object.keys(polishSchema(['tips']).properties!)).toEqual(['tips'])
        const p = polishPrompt(input({ scopes: ['points'] }))
        expect(p).toContain('櫛田神社')
        expect(p).not.toContain('要找餐廳的時段')
    })
    it('代號對不上、重複、空的都丟掉，餐廳最多 3 家', () => {
        const shop = (name: string) => ({ name, local: name, why: '好吃' })
        const out = normalizePolish({
            food: [{ id: 'lunch@a', options: ['1', '2', '3', '4'].map(shop) }, { id: 'dinner@z', options: [shop('x')] }],
            points: [{ id: 'a', text: '看山笠' }, { id: 'a', text: '第二次' }, { id: 'b', text: '沒有這站' }], tips: [{ id: 'a', text: '  ' }],
        }, input())
        expect(out.food).toHaveLength(1)
        expect(out.food[0].options).toHaveLength(3)
        expect(out.points).toEqual([{ id: 'a', text: '看山笠' }])
        expect(out.tips).toEqual([])
    })
    it('沒勾的種類就算 AI 有回也不收；回傳壞掉不會當機', () => {
        expect(normalizePolish({ points: [{ id: 'a', text: 'x' }] }, input({ scopes: ['food'] })).points).toEqual([])
        expect(normalizePolish(null, input())).toEqual({ food: [], points: [], tips: [] })
    })
})
