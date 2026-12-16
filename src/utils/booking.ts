/**
 * 預訂狀態（P5 輕量版）：每一站可以標已訂／待訂，記確認碼、訂位截止日、免費取消期限。
 * 資料放在 Event.booking（跟著每天的行程一起存與同步）；沒有這欄就是「不用訂」。
 *
 * 純函式：整理預訂總表、卡片標籤、出發倒數的待訂數。
 */
import type { Booking, Day, Event } from '../stores/types'
import { dayIsoDate } from './today'

/** 快到免費取消期限：幾天內 */
export const CANCEL_SOON_DAYS = 7

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** 這種站通常要訂：預訂區塊預設展開 */
export function bookingSuggested(ev: Pick<Event, 'category' | 'bookingLink' | 'ticketLink'>): boolean {
    return ev.category === 'stay' || ev.category === 'flight' || ev.category === 'transport' || !!ev.bookingLink || !!ev.ticketLink
}

/** 存檔前整理：去空白、拿掉空欄位與不合格式的日期；待訂才留截止日 */
export function cleanBooking(b?: Partial<Booking> | null): Booking | undefined {
    if (!b || (b.status !== 'booked' && b.status !== 'todo')) return undefined
    const out: Booking = { status: b.status }
    const code = (b.code || '').trim().slice(0, 60)
    const note = (b.note || '').trim().slice(0, 200)
    if (code) out.code = code
    if (b.status === 'todo' && b.deadline && ISO.test(b.deadline)) out.deadline = b.deadline
    if (b.freeCancelUntil && ISO.test(b.freeCancelUntil)) out.freeCancelUntil = b.freeCancelUntil
    if (note) out.note = note
    return out
}

/** 兩個日期差幾天（b − a） */
export function daysBetween(a: string, b: string): number {
    const [y1, m1, d1] = a.split('-').map(Number)
    const [y2, m2, d2] = b.split('-').map(Number)
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

/** 1/15 這種短日期 */
export const shortDate = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number)
    return `${m}/${d}`
}

export interface BookingItem {
    dayIndex: number
    eventIndex: number
    event: Event
    booking: Booking
    /** 這站在哪一天（YYYY-MM-DD） */
    date: string
}

/** 全部標了預訂的站，依日期、時間排 */
export function listBookings(days: Day[], startDate: string): BookingItem[] {
    const out: BookingItem[] = []
    days.forEach((day, dayIndex) => {
        (day.events || []).forEach((event, eventIndex) => {
            const booking = cleanBooking(event.booking)
            if (!booking) return
            out.push({ dayIndex, eventIndex, event, booking, date: startDate ? dayIsoDate(startDate, dayIndex) : '' })
        })
    })
    return out.sort((a, b) => a.dayIndex - b.dayIndex || (a.event.time || '').localeCompare(b.event.time || ''))
}

/** 還能免費取消、而且 7 天內到期 */
export function cancelSoon(b: Booking, today: string): boolean {
    if (!b.freeCancelUntil) return false
    const d = daysBetween(today, b.freeCancelUntil)
    return d >= 0 && d <= CANCEL_SOON_DAYS
}

/** 待訂而且已經過了截止日 */
export const overdue = (b: Booking, today: string) => b.status === 'todo' && !!b.deadline && b.deadline < today

export interface BookingSummary { total: number; booked: number; todo: number; cancelSoon: number; overdue: number }

export function bookingSummary(items: BookingItem[], today: string): BookingSummary {
    return {
        total: items.length,
        booked: items.filter(i => i.booking.status === 'booked').length,
        todo: items.filter(i => i.booking.status === 'todo').length,
        cancelSoon: items.filter(i => cancelSoon(i.booking, today)).length,
        overdue: items.filter(i => overdue(i.booking, today)).length,
    }
}

export type BookingFilter = 'all' | 'todo' | 'cancel'

export function filterBookings(items: BookingItem[], filter: BookingFilter, today: string): BookingItem[] {
    if (filter === 'todo') return items.filter(i => i.booking.status === 'todo')
    if (filter === 'cancel') return items.filter(i => cancelSoon(i.booking, today))
    return items
}

export interface BookingBadge { text: string; tone: 'ok' | 'todo' | 'warn' | 'muted' }

/** 標籤顏色（Tailwind class） */
export const BADGE_TONE: Record<BookingBadge['tone'], string> = {
    ok: 'bg-[#E3F1E4] text-[#2F6B3A]',
    todo: 'bg-[#FFF1C9] text-[#8A6A06]',
    warn: 'bg-[#FBE3DD] text-[#A63D2A]',
    muted: 'bg-gray-100 text-gray-500',
}

/** 行程卡片上的小標籤 */
export function bookingBadges(b: Booking | undefined, today: string): BookingBadge[] {
    const booking = cleanBooking(b)
    if (!booking) return []
    const out: BookingBadge[] = []
    if (booking.status === 'booked') out.push({ text: '已訂', tone: 'ok' })
    else if (booking.deadline) out.push({ text: `待訂・${shortDate(booking.deadline)} 前`, tone: overdue(booking, today) ? 'warn' : 'todo' })
    else out.push({ text: '待訂', tone: 'todo' })
    if (booking.freeCancelUntil) {
        const d = daysBetween(today, booking.freeCancelUntil)
        if (d >= 0) out.push({ text: `${shortDate(booking.freeCancelUntil)} 前可免費取消`, tone: d <= CANCEL_SOON_DAYS ? 'warn' : 'muted' })
    }
    return out
}
