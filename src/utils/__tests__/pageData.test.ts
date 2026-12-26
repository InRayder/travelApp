import { describe, expect, it } from 'vitest'
import { costData, listData, peopleData, tripData } from '../pageData'
import type { ChecklistCategory, Day, Expense } from '../../stores/types'

const SECRET = '不能給'
const days = [{ id: 'd1', events: [{ id: 'e1', title: '太宰府天滿宮', time: '10:00', location: '太宰府市', category: 'fun', note: SECRET, confirmation: SECRET, cost: 999, link: SECRET, photos: [SECRET], lat: 33.5, lng: 130.5 }] }] as unknown as Day[]
const expense = (o: object) => ({ id: 'x', title: '拉麵', amount: 980, currency: 'JPY', category: 'food', date: '2027-01-02', payer: 'uid-abc', split: ['uid-abc', 'uid-b'], note: SECRET, receipt: SECRET, ...o }) as unknown as Expense

describe('給頁面的資料', () => {
    it('行程只給列出來的欄位', () => {
        const d = tripData({ title: '福岡', startDate: '2027-01-02', days, travelers: ['uid-abc'], destination: { country: '日本', city: '福岡' } })
        expect(JSON.stringify(d)).not.toContain(SECRET)
        expect(Object.keys(d.days[0].stops[0]).sort()).toEqual(['id', 'kind', 'lat', 'lng', 'name', 'place', 'time', 'type'])
        expect(d).toMatchObject({ start: '2027-01-02', end: '2027-01-02', people: 1 })
    })
    it('花費：沒同意旅伴名字就不給誰付的，還款不算，帳號代號不外流', () => {
        const t = { expenses: [expense({}), expense({ kind: 'settlement' })], currency: 'JPY', categories: [{ id: 'food', name: '餐飲' }] as never, travelers: ['uid-abc', 'uid-b'] }
        expect(costData(t, false).items).toEqual([{ title: '拉麵', amount: 980, currency: 'JPY', category: '餐飲', date: '2027-01-02' }])
        expect(costData(t, true).items[0]).toMatchObject({ payer: 'p1', split: ['p1', 'p2'] })
        expect(JSON.stringify([costData(t, true), peopleData(t.travelers, { 'uid-abc': '小安' })])).not.toMatch(/uid-|不能給/)
    })
    it('清單只給文字和勾了沒', () => {
        expect(listData([{ id: 'c', name: '行李', items: [{ id: 'i', text: '護照', checked: true, assignee: SECRET }] }] as unknown as ChecklistCategory[])).toEqual([{ name: '行李', items: [{ text: '護照', done: true }] }])
    })
})
