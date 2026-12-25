import { describe, expect, it } from 'vitest'
import { emptyBooked } from '../services/bookings'
import type { Event } from '../stores/types'
import { emptyOrder, type OrderKind } from './orders'
import { mergeOrders, ordersToBooked, placeOrders, tripFromOrders } from './planOrders'

const NOW = { startDate: '2027-02-01', days: 4 }

const o = (kind: OrderKind, date: string, x: object) => ({ ...emptyOrder(kind, date), ...x })
const fly = (date: string, flightNo: string, from: string, to: string, time: string, endTime = '') => o('flight', date, { flightNo, from, to, time, endTime })
const ev = (x: Partial<Event>): Event => ({ id: crypto.randomUUID(), title: '', location: '', category: 'fun', time: '10:00', cost: 0, ...x })
const day = (...events: Event[]) => ({ dateStr: '', events })

const GO = [fly('2027-01-04', 'CX1', 'TPE', 'HKG', '08:00', '10:00'), fly('2027-01-04', 'CX2', 'HKG', 'FUK', '12:00', '16:30')]
const BACK = [fly('2027-01-08', 'CX3', 'FUK', 'HKG', '09:00', '12:00'), fly('2027-01-08', 'CX4', 'HKG', 'TPE', '14:00', '16:00')]

describe('從訂單看出行程', () => {
    it('轉機：去程看最後一段，回程看第一段', () => {
        expect(tripFromOrders([...BACK, ...GO], NOW)).toEqual({ startDate: '2027-01-04', days: 5, arr: 990, dep: 540, city: { name: '福岡', country: 'jp' } })
    })
    it('只有回程、當天來回、回程還沒訂', () => {
        expect(tripFromOrders([BACK[1]], NOW)).toEqual({ startDate: '2027-01-08', dep: 840 })
        expect(tripFromOrders([fly('2027-01-04', 'A1', 'TPE', 'OKA', '08:00', '10:30'), fly('2027-01-04', 'A2', 'OKA', 'TPE', '19:00')], NOW)).toMatchObject({ arr: 630, dep: 1140 })
        const open = tripFromOrders([fly('2027-01-04', 'A1', 'TPE', 'NRT', '08:00', '12:00'), fly('2027-01-06', 'A2', 'NRT', 'CTS', '09:00', '11:00')], NOW)
        expect(open.dep).toBeUndefined()
        expect(open.days).toBe(4)
    })
    it('半夜才到：第一天不排', () => expect(tripFromOrders([fly('2027-01-04', 'A1', 'TPE', 'NRT', '20:55', '01:00')], NOW).arr).toBe(1439))
    it('只有住宿：入住到退房', () => expect(tripFromOrders([o('stay', '2027-01-04', { title: '飯店', endDate: '2027-01-07' })], NOW)).toEqual({ startDate: '2027-01-04', days: 4, hotel: '飯店' }))
    it('只有票券：天數不會變少；本來就在日期裡的什麼都不改', () => {
        const tickets = [o('other', '2027-01-06', { title: '水族館' }), o('other', '2027-01-07', { title: '居酒屋' })]
        expect(tripFromOrders(tickets, NOW)).toEqual({ startDate: '2027-01-06', days: 4 })
        expect(tripFromOrders(tickets, { startDate: '2027-01-05', days: 4 })).toEqual({})
    })
    it('同一份匯入兩次不會變兩筆', () => expect(mergeOrders(GO, GO.map(x => ({ ...x, id: 'n' })))).toHaveLength(2))
})

describe('AI 精靈', () => {
    it('轉機合成一段給 AI，建好後拆回來補確認碼；AI 沒排的留著', () => {
        const orders = [...GO.map(x => ({ ...x, code: 'PNR123' })), o('other', '2027-01-04', { title: '夜景巴士', time: '19:00' })]
        const b = ordersToBooked(orders, emptyBooked())
        expect(b.outbound).toEqual({ flightNo: 'CX1、CX2', from: 'TPE', to: 'FUK', date: '2027-01-04', dep: '08:00', arr: '16:30' })
        expect(b.other).toBe('1/4 19:00 夜景巴士')
        expect(ordersToBooked(orders, b).other).toBe(b.other)
        const flight = ev({ category: 'flight', title: '抵達 FUK', transports: [{ type: 'flight', flightNo: 'CX1、CX2', depAirport: 'TPE', arrAirport: 'FUK' }], booking: { status: 'booked' } })
        const r = placeOrders({ days: [day(flight)], backups: [], startDate: '2027-01-04' }, orders, true)
        expect(r.days[0].events).toHaveLength(1)
        expect(r.days[0].events[0]).toMatchObject({ booking: { code: 'PNR123' }, transports: [{ flightNo: 'CX1' }, { flightNo: 'CX2' }] })
        expect(r.left.map(x => x.title)).toEqual(['夜景巴士'])
    })
})

describe('放進五步規劃的結果', () => {
    it('第二天才入住：不會第一天也住', () => {
        const plan = [day(ev({ category: 'stay', title: '博多飯店' })), day()]
        const r = placeOrders({ days: plan, backups: [], startDate: '2027-01-04' }, [o('stay', '2027-01-05', { title: '博多飯店', endDate: '2027-01-06' })])
        expect(r.days.map(d => d.events.length)).toEqual([0, 1])
    })
    it('放不下、在備案的票券，照訂單的日期放回去', () => {
        const r = placeOrders({ days: [day(), day()], backups: [ev({ title: '水族館' }), ev({ title: '別的' })], startDate: '2027-01-04' }, [o('other', '2027-01-05', { title: '水族館', time: '13:00' })])
        expect(r.days[1].events).toMatchObject([{ title: '水族館', time: '13:00', booking: { status: 'booked' } }])
        expect(r.backups.map(b => b.title)).toEqual(['別的'])
    })
})
