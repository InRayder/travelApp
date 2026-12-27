import { describe, expect, it } from 'vitest'
import type { Event } from '../../stores/types'
import { dateText, dayText, splitDate } from '../dayLabel'
import { nextChip } from '../nextChip'
import { checkoutStay } from '../today'
import { splitLegs } from '../transportDisplay'

const ev = (time: string, x: Partial<Event> = {}): Event => ({ id: time, title: time, location: '', category: 'fun', time, cost: 0, ...x })

describe('日期列的字', () => {
    it('英文、中文的星期都認得，沒有星期也行', () => {
        expect(splitDate('1/5 (Tue)')).toEqual({ md: '1/5', w: '二' })
        expect(splitDate('1/5（二）')).toEqual({ md: '1/5', w: '二' })
        expect(splitDate('1/5')).toEqual({ md: '1/5', w: '' })
        expect(dateText('1/5 (Tue)')).toBe('1/5（二）')
    })
    it('三種顯示方式', () => {
        expect(dayText('1/5 (Tue)', 1, 'date')).toEqual(['1/5', '週二'])
        expect(dayText('1/5 (Tue)', 1, 'day')).toEqual(['Day 2', '週二'])
        expect(dayText('1/5 (Tue)', 1, 'both')).toEqual(['Day 2', '1/5 二'])
    })
})

describe('下一站那句話', () => {
    const at = (h: number, m: number) => new Date(2027, 0, 5, h, m)
    it('還早、到附近、過了時間', () => {
        expect(nextChip(ev('12:00'), at(11, 30), 20, true)).toBe('你在附近，到了嗎？')
        expect(nextChip(ev('12:00'), at(12, 0), 0, false)).toBe('現在該到了')
        expect(nextChip(ev('12:00'), at(12, 20), 0, false)).toBe('比計畫晚 20 分了')
        expect(nextChip(ev('12:00'), at(11, 30), 20, false)).toContain('20')
    })
})

it('要退房的是那天到期的住宿', () => {
    const hotel = ev('15:00', { category: 'stay', stayInfo: { endDate: '2027-01-09' } as Event['stayInfo'] })
    expect(checkoutStay([{ dateStr: '', events: [hotel] }], '2027-01-09')).toBe(hotel)
    expect(checkoutStay([{ dateStr: '', events: [hotel] }], '2027-01-08')).toBeNull()
})

it('景點的交通都在前面；交通站自己那一段留在站裡', () => {
    const t = [{ type: 'walk' }, { type: 'public' }] as Event['transports']
    expect(splitLegs(ev('12:00', { transports: t }))).toEqual({ before: t, own: [] })
    expect(splitLegs(ev('12:00', { category: 'transport', transports: [{ type: 'express' }] as Event['transports'] })).own).toHaveLength(1)
})
