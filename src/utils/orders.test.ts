import { describe, expect, it } from 'vitest'
import { tripToIcs } from '../../shared/takeout.js'
import type { Event } from '../stores/types'
import { applyOrders, dayIndexOf, emptyOrder, findMatch, maskPrivate, orderProblem, ordersFromIcs, settleOrder, tripRange, type OrderDraft } from './orders'

const ev = (o: Partial<Event>): Event => ({ id: 'e', title: 'A', location: '', category: 'fun', time: '10:00', cost: 0, ...o })
const trip = (...days: Event[][]) => ({ startDate: '2027-01-04', days: days.map(events => ({ dateStr: '', events })) })
const order = (kind: OrderDraft['kind'], o: Partial<OrderDraft>): OrderDraft => ({ ...emptyOrder(kind, '2027-01-04'), ...o })
const flight = (o: Partial<OrderDraft> = {}) => order('flight', { flightNo: 'IT720', from: 'TPE', to: 'FUK', time: '08:00', endTime: '11:15', code: 'NEW123', ...o })
const stay = (o: Partial<OrderDraft> = {}) => order('stay', { title: '博多站前飯店', endDate: '2027-01-08', time: '16:00', endTime: '10:00', code: 'S-9', ...o })

describe('遮個資', () => {
    it('護照、信用卡、證號、生日、email 遮掉，訂位代號、票號、飯店電話留著', () => {
        const r = maskPrivate('旅客 WANG 護照號碼：312345678\n生日 1990/05/06\n卡號 4111 1111 1111 1111\nA123456789 me@example.com\n訂位代號 K7X2QP 票號 695-2412345678 訂單編號 987654321\n電話 092-431-1111 2027/01/04')
        expect(r.count).toBe(5)
        expect(r.text).not.toMatch(/312345678|1990|4111|A123456789|example\.com/)
        for (const keep of ['K7X2QP', '695-2412345678', '987654321', '092-431-1111', '2027/01/04']) expect(r.text).toContain(keep)
    })
    it('表格標題和護照號碼分開也遮；沒提到護照的長數字不動', () => {
        expect(maskPrivate('姓名 Passport No. 國籍\nWANG 312345678 TWN').text).not.toContain('312345678')
        expect(maskPrivate('Booking 312345678\n住宿 312345679').count).toBe(0)
        // 16 碼但不是合法卡號
        expect(maskPrivate('4111 1111 1111 1112').count).toBe(0)
    })
})

describe('行事曆檔', () => {
    const ics = (...body: string[]) => ['BEGIN:VCALENDAR', ...body, 'END:VCALENDAR'].join('\r\n')
    it('航班：兩端各用當地時間，折行和提醒區塊不影響', () => {
        const [o] = ordersFromIcs(ics('BEGIN:VEVENT', 'DTSTART:20270104T000000Z', 'DTEND:20270104T021500Z', 'SUMMARY:Flight IT 720 TPE - ', ' FUK', 'DESCRIPTION:Booking reference: TW7Q2K\\nBye', 'BEGIN:VALARM', 'SUMMARY:x', 'END:VALARM', 'END:VEVENT'), 'jp')
        expect(o).toMatchObject({ kind: 'flight', flightNo: 'IT720', from: 'TPE', to: 'FUK', date: '2027-01-04', time: '08:00', endTime: '11:15', code: 'TW7Q2K' })
    })
    it('整天跨日的是住宿；有寫時區的換成目的地時間；取消的不列', () => {
        const list = ordersFromIcs(ics(
            'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:20270104', 'DTEND;VALUE=DATE:20270108', 'SUMMARY:博多的家', 'LOCATION:福岡市\\, 博多区', 'END:VEVENT',
            'BEGIN:VEVENT', 'DTSTART;TZID="Asia/Taipei":20270105T180000', 'DTEND;TZID=Asia/Taipei:20270105T193000', 'SUMMARY:壽司', 'END:VEVENT',
            'BEGIN:VEVENT', 'DTSTART:20270106T100000', 'SUMMARY:美術館', 'END:VEVENT',
            'BEGIN:VEVENT', 'DTSTART:20270106T100000', 'SUMMARY:不去了', 'STATUS:CANCELLED', 'END:VEVENT'), 'jp')
        expect(list).toMatchObject([
            { kind: 'stay', title: '博多的家', place: '福岡市, 博多区', date: '2027-01-04', endDate: '2027-01-08', time: '' },
            { kind: 'other', title: '壽司', date: '2027-01-05', time: '19:00', endTime: '20:30' },
            { kind: 'other', title: '美術館', date: '2027-01-06', time: '10:00' },
        ])
    })
    it('自己匯出的檔案讀得回來；不是行事曆的內容回空的', () => {
        const e = ev({ title: '抵達 FUK', category: 'flight', time: '08:00', endTime: '11:15', transports: [{ type: 'flight', flightNo: 'IT720', depAirport: 'TPE', arrAirport: 'FUK', dep: '08:00', arr: '11:15' }] })
        expect(ordersFromIcs(tripToIcs({ title: 'x', startDate: '2027-01-04', destinationId: 'jp', days: [{ events: [e] }] }), 'jp')).toMatchObject([{ flightNo: 'IT720', time: '08:00', endTime: '11:15' }])
        expect(ordersFromIcs('<html>', 'jp')).toEqual([])
    })
})

describe('比對與檢查', () => {
    it('班號加日期、同名住宿是同一筆；退房那站不算；別的住宿讓人自己選', () => {
        const f = ev({ id: 'f', category: 'flight', transports: [{ type: 'flight', flightNo: 'IT 0720' }] })
        const t = trip([f, ev({ id: 'out', title: '退房', category: 'stay' }), ev({ id: 'h', title: '博多站前飯店（寄放行李）', category: 'stay' })], [f])
        expect(findMatch(flight(), t)).toMatchObject({ event: { id: 'f' }, sure: true })
        expect(findMatch(flight({ flightNo: 'BR106' }), t)).toBeNull()
        expect(findMatch(stay(), t)).toMatchObject({ event: { id: 'h' }, sure: true })
        expect(settleOrder(stay(), t).target).toBe('h')
        expect(findMatch(stay({ title: '天神旅館' }), t)).toMatchObject({ sure: false })
        expect(settleOrder(stay({ title: '天神旅館' }), t).target).toBe('')
    })
    it('缺資料、日期不在行程裡的先不勾', () => {
        const t = trip([], [])
        expect([dayIndexOf(t, '2027-01-03'), dayIndexOf(t, '2027-01-05'), dayIndexOf(t, '2027-01-06')]).toEqual([-1, 1, -1])
        expect(orderProblem(flight({ date: '2027-02-01' }), t)).toContain('不在這趟')
        expect(orderProblem(stay({ endDate: '2027-01-04' }), t)).toContain('退房日')
        expect(orderProblem(stay({ title: ' ' }), t)).toContain('名稱')
        expect(settleOrder(flight({ time: '' }), t).keep).toBe(false)
        expect(settleOrder(flight(), t).keep).toBe(true)
        expect(tripRange(t)).toBe('1/4 到 1/5')
    })
})

describe('放進行程', () => {
    it('已經有的只補空白，填過的一個都不動', () => {
        const old = ev({ id: 'f', title: '出發！', category: 'flight', time: '07:30', cost: 900, notes: '我的備註', booking: { status: 'todo', deadline: '2027-01-01', note: '靠窗' }, transports: [{ type: 'public', line: '機場線' }, { type: 'flight', flightNo: 'IT720', dep: '08:05', cost: 900 }] })
        const t = trip([old], [])
        const r = applyOrders([{ ...flight({ note: '總額 5000' }), target: 'f' }], t)
        expect(r).toMatchObject({ added: 0, filled: 1 })
        expect(r.days[0].events).toEqual([{ ...old, booking: { status: 'booked', code: 'NEW123', note: '靠窗' }, transports: [old.transports![0], { type: 'flight', flightNo: 'IT720', dep: '08:05', cost: 900, depAirport: 'TPE', arrAirport: 'FUK', arr: '11:15' }] }])
        expect(t.days[0].events[0]).toBe(old)
        const again = applyOrders([{ ...flight({ code: 'OTHER' }), target: 'f' }], { ...t, days: r.days })
        expect(again.days[0].events[0].booking?.code).toBe('NEW123')
    })
    it('新的：去程、回程、住宿、票券放到對的那天，沒勾和有問題的跳過', () => {
        const r = applyOrders([
            flight(), flight({ flightNo: 'IT721', from: 'FUK', to: 'TPE', date: '2027-01-06', time: '16:10', endTime: '17:30' }),
            stay({ endDate: '2027-01-06' }), order('other', { title: '水族館', date: '2027-01-05', category: 'fun' }),
            stay({ keep: false }), flight({ date: '2028-01-01' }),
        ], trip([], [], []))
        expect(r).toMatchObject({ added: 4, filled: 0 })
        expect(r.days.map(d => d.events.map(e => e.title))).toEqual([['抵達 FUK', '博多站前飯店'], ['水族館'], ['搭機返程（TPE）']])
        expect(r.days[0].events[1]).toMatchObject({ category: 'stay', time: '16:00', booking: { status: 'booked', code: 'S-9' }, stayInfo: { startDate: '2027-01-04', endDate: '2027-01-06', checkIn: '16:00', checkOut: '10:00' } })
    })
})
