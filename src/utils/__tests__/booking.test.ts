import { describe, expect, it } from 'vitest'
import type { Day } from '../../stores/types'
import { bookingBadges, bookingSuggested, bookingSummary, cleanBooking, daysBetween, filterBookings, listBookings } from '../booking'

const ev = (title: string, time: string, extra: Record<string, unknown> = {}) => ({ id: title, title, time, location: '', category: 'fun', cost: 0, ...extra })

describe('預訂狀態', () => {
    it('存檔前整理：不用訂就拿掉、空白與錯的日期不留、截止日只給待訂', () => {
        expect(cleanBooking(undefined)).toBeUndefined()
        expect(cleanBooking({ status: 'none' as any, code: 'X' })).toBeUndefined()
        expect(cleanBooking({ status: 'booked', code: '  AB12  ', deadline: '2027-01-01', freeCancelUntil: '2027-01-02', note: ' ' }))
            .toEqual({ status: 'booked', code: 'AB12', freeCancelUntil: '2027-01-02' })
        expect(cleanBooking({ status: 'todo', deadline: '2027-01-01', freeCancelUntil: '1/2' })).toEqual({ status: 'todo', deadline: '2027-01-01' })
    })

    it('住宿、航班、交通、有訂位或購票連結的站預設展開', () => {
        expect(bookingSuggested({ category: 'stay' })).toBe(true)
        expect(bookingSuggested({ category: 'flight' })).toBe(true)
        expect(bookingSuggested({ category: 'fun', ticketLink: 'https://x' })).toBe(true)
        expect(bookingSuggested({ category: 'food' })).toBe(false)
    })

    it('總表依日期排，算出待訂、快到取消期限、過了截止日', () => {
        const days = [
            { dateStr: '', events: [ev('飯店', '15:00', { category: 'stay', booking: { status: 'booked', code: 'H1', freeCancelUntil: '2027-01-06' } }), ev('拉麵', '12:00')] },
            { dateStr: '', events: [ev('牛腸鍋', '19:00', { booking: { status: 'todo', deadline: '2027-01-02' } }), ev('門票', '10:00', { booking: { status: 'todo' } })] },
        ] as unknown as Day[]
        const items = listBookings(days, '2027-01-04')
        expect(items.map(i => [i.event.title, i.date])).toEqual([['飯店', '2027-01-04'], ['門票', '2027-01-05'], ['牛腸鍋', '2027-01-05']])
        expect(bookingSummary(items, '2027-01-03')).toEqual({ total: 3, booked: 1, todo: 2, cancelSoon: 1, overdue: 1 })
        expect(filterBookings(items, 'todo', '2027-01-03').map(i => i.event.title)).toEqual(['門票', '牛腸鍋'])
        expect(filterBookings(items, 'cancel', '2027-01-03').map(i => i.event.title)).toEqual(['飯店'])
        // 取消期限已經過了就不算快到
        expect(bookingSummary(items, '2027-01-07').cancelSoon).toBe(0)
    })

    it('卡片標籤', () => {
        expect(bookingBadges(undefined, '2027-01-01')).toEqual([])
        expect(bookingBadges({ status: 'booked', freeCancelUntil: '2027-01-05' }, '2027-01-01'))
            .toEqual([{ text: '已訂', tone: 'ok' }, { text: '1/5 前可免費取消', tone: 'warn' }])
        expect(bookingBadges({ status: 'booked', freeCancelUntil: '2027-02-05' }, '2027-01-01')[1].tone).toBe('muted')
        expect(bookingBadges({ status: 'booked', freeCancelUntil: '2026-12-31' }, '2027-01-01')).toHaveLength(1)
        expect(bookingBadges({ status: 'todo', deadline: '2027-01-15' }, '2027-01-01')).toEqual([{ text: '待訂・1/15 前', tone: 'todo' }])
        expect(bookingBadges({ status: 'todo', deadline: '2026-12-15' }, '2027-01-01')[0].tone).toBe('warn')
        expect(bookingBadges({ status: 'todo' }, '2027-01-01')).toEqual([{ text: '待訂', tone: 'todo' }])
    })

    it('日期相減', () => {
        expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
        expect(daysBetween('2027-01-02', '2027-01-01')).toBe(-1)
    })
})
