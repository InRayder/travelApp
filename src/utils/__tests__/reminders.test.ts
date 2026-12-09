import { describe, it, expect } from 'vitest'
import { buildReminders, DEFAULT_PREFS, destinationTimeZone, zonedToUtc } from '../reminders'

describe('旅途提醒', () => {
    it('時區換算', () => {
        // 東京 2027-01-04 07:30 = UTC 2027-01-03 22:30
        expect(new Date(zonedToUtc('2027-01-04', 450, 'Asia/Tokyo')).toISOString()).toBe('2027-01-03T22:30:00.000Z')
        expect(new Date(zonedToUtc('2027-07-01', 600, 'Europe/Paris')).toISOString()).toBe('2027-07-01T08:00:00.000Z')
        expect(destinationTimeZone('kr')).toBe('Asia/Seoul')
    })
    it('早安、出門、晚上三種提醒，只留還沒到的', () => {
        const days = [{
            dateStr: '1/4', events: [
                { title: '金鱗湖', time: '12:00', lat: 33.26, lng: 131.36 },
                { title: '由布院之森', time: '09:17', transports: [{ type: 'express', line: '特急 由布院之森', dep: '09:17' }] },
            ],
        }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', DEFAULT_PREFS, Date.UTC(2026, 11, 1))
        expect(r.map(x => x.kind)).toEqual(['morning', 'leave', 'leave', 'evening'])
        expect(r[0]).toMatchObject({ body: '第一站 09:17 由布院之森，共 2 站', lat: 33.26, date: '2027-01-04' })
        expect(new Date(r[1].at).toISOString()).toBe('2027-01-04T00:02:00.000Z')
        expect(r[1].body).toBe('下一站：由布院之森（特急 由布院之森 09:17）')
        const later = buildReminders(days, '2027-01-04', 'Asia/Tokyo', DEFAULT_PREFS, Date.UTC(2027, 0, 4, 2))
        expect(later.map(x => x.kind)).toEqual(['leave', 'evening'])
    })
    it('可以關掉某種提醒', () => {
        const days = [{ dateStr: '1/4', events: [{ title: 'A', time: '10:00' }] }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', { ...DEFAULT_PREFS, morning: false, evening: false }, 0)
        expect(r.map(x => x.kind)).toEqual(['leave'])
    })
})
