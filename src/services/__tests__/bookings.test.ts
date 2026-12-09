import { describe, it, expect } from 'vitest'
import { bookedBrief, fixedForDay, hasBooked, mergeFixed, mergeParsed, normalizeParsed, stayOnNight, emptyBooked, type Booked } from '../bookings'
import type { Event } from '../../stores/types'

const booked: Booked = {
    outbound: { flightNo: 'IT720', from: 'TPE', to: 'FUK', date: '2027-01-04', dep: '08:00', arr: '11:15' },
    inbound: { flightNo: 'IT721', from: 'FUK', to: 'TPE', date: '2027-01-08', dep: '16:10', arr: '17:30' },
    stays: [
        { name: 'Hotel Hakata', checkIn: '2027-01-04', checkOut: '2027-01-06', address: '博多駅東', checkOutTime: '10:00' },
        { name: '由布院 玉の湯', checkIn: '2027-01-06', checkOut: '2027-01-08' },
    ],
    other: 'JR 九州 3 日券',
}
const ev = (title: string, time: string, category: Event['category'] = 'fun', endTime?: string): Event =>
    ({ id: title, title, time, category, location: '', cost: 0, ...(endTime ? { endTime } : {}) })

describe('已訂好的機票與住宿', () => {
    it('沒填就不算；填了會寫進給 AI 的說明', () => {
        expect(hasBooked(emptyBooked())).toBe(false)
        expect(hasBooked({ ...emptyBooked(), outbound: { flightNo: 'X', from: '', to: '', date: '2027-01-04', dep: '', arr: '' } })).toBe(false)
        const b = bookedBrief(booked)
        expect(b).toContain('去程：IT720 TPE→FUK，2027-01-04 08:00 起飛、11:15 抵達')
        expect(b).toContain('2027-01-04 入住、2027-01-06 退房「Hotel Hakata」')
        expect(b).toContain('JR 九州 3 日券')
    })

    it('每晚住哪', () => {
        expect(stayOnNight(booked, '2027-01-05')?.name).toBe('Hotel Hakata')
        expect(stayOnNight(booked, '2027-01-06')?.name).toBe('由布院 玉の湯')
        expect(stayOnNight(booked, '2027-01-08')).toBeNull()
    })

    it('抵達日：放航班與入住，第一站從抵達後 1 小時開始', () => {
        const f = fixedForDay(booked, '2027-01-04')
        expect(f.skip).toEqual(['flight', 'stay'])
        expect(f.rules.join()).toContain('12:15 之後開始')
        const flight = f.events.find(e => e.category === 'flight')!
        expect(flight).toMatchObject({ time: '08:00', endTime: '11:15' })
        expect(flight.transports?.[0]).toMatchObject({ type: 'flight', flightNo: 'IT720', depAirport: 'TPE', arrAirport: 'FUK', duration: 195 })
        const stay = f.events.find(e => e.category === 'stay')!
        expect(stay.stayInfo).toMatchObject({ startDate: '2027-01-04', endDate: '2027-01-06', checkOut: '10:00' })
        expect(stay.notes).toContain('住 2 晚')

        const merged = mergeFixed([ev('AI 自己排的飯店', '20:00', 'stay'), ev('一蘭', '13:00', 'food', '14:00'), ev('屋台', '19:00', 'food', '20:30')], f, booked, '2027-01-04')
        expect(merged.map(e => e.title)).toEqual(['抵達 FUK', '一蘭', '屋台', 'Hotel Hakata'])
        expect(merged[3].time).toBe('21:00')
    })

    it('續住日：不排住宿、從飯店出發；換飯店那天有退房時間', () => {
        const mid = fixedForDay(booked, '2027-01-05')
        expect(mid.events).toEqual([])
        expect(mid.skip).toEqual(['stay'])
        expect(mid.rules.join()).toContain('續住「Hotel Hakata」')
        const move = fixedForDay(booked, '2027-01-06')
        expect(move.rules.join()).toContain('今天退房 10:00')
        expect(move.events[0].title).toBe('由布院 玉の湯')
    })

    it('回程日：起飛後的行程拿掉，要提早到機場', () => {
        const f = fixedForDay(booked, '2027-01-08')
        expect(f.rules.join()).toContain('14:10 前要到機場')
        const merged = mergeFixed([ev('早餐', '09:00'), ev('前往機場', '14:00'), ev('太晚了', '17:00')], f, booked, '2027-01-08')
        expect(merged.map(e => e.title)).toEqual(['早餐', '前往機場', '搭機返程（TPE）'])
    })

    it('讀訂單：整理格式、第一班當去程、最後一班當回程，飯店不重複', () => {
        const p = normalizeParsed({
            flights: [
                { flightNo: 'it721', from: 'FUK', to: 'TPE', date: '2027/1/8', dep: '16:10', arr: '17:30' },
                { flightNo: 'it720', from: 'TPE', to: 'FUK', date: '2027-01-04', dep: '8:00', arr: '11:15' },
                { flightNo: 'bad', from: '', to: '', date: '', dep: '', arr: '' },
            ],
            stays: [{ name: 'Hotel Hakata', checkIn: '2027-01-04', checkOut: '2027-01-06', notes: '含早' }, { name: '壞的', checkIn: '2027-01-06', checkOut: '2027-01-05' }],
            other: '',
        })
        expect(p.flights.map(f => f.flightNo)).toEqual(['IT720', 'IT721'])
        expect(p.flights[0].dep).toBe('08:00')
        expect(p.stays).toHaveLength(1)
        const m = mergeParsed({ ...emptyBooked(), stays: [{ name: 'Hotel Hakata', checkIn: '2027-01-04', checkOut: '2027-01-06' }] }, p)
        expect(m.outbound?.flightNo).toBe('IT720')
        expect(m.inbound?.flightNo).toBe('IT721')
        expect(m.stays).toHaveLength(1)
    })
})
