import { describe, it, expect } from 'vitest'
import { sanitizeReminders, sanitizeSubscription, weatherLine } from '../pushCore.js'

describe('旅途提醒（伺服器）', () => {
    it('訂閱只接受 https 端點與正確金鑰', () => {
        const ok = { endpoint: 'https://fcm.googleapis.com/fcm/send/abcdef123', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }
        expect(sanitizeSubscription(ok)).toEqual(ok)
        expect(sanitizeSubscription({ ...ok, endpoint: 'http://evil' })).toBeNull()
        expect(sanitizeSubscription({ endpoint: ok.endpoint, keys: { p256dh: 'x', auth: 'y' } })).toBeNull()
    })
    it('提醒：過期、太遠、未知種類、外部網址都擋掉', () => {
        const now = Date.UTC(2027, 0, 1)
        const list = [
            { id: 'm-1', kind: 'morning', at: now + 3600_000, title: '早安', body: 'x', url: '/today', lat: 33, lng: 130, date: '2027-01-01' },
            { id: 'old', kind: 'leave', at: now - 3600_000, title: 'a', body: 'b' },
            { id: 'far', kind: 'leave', at: now + 90 * 86400_000, title: 'a', body: 'b' },
            { id: 'bad', kind: 'hack', at: now + 1000, title: 'a', body: 'b' },
            { id: 'l-2', kind: 'leave', at: now + 1000, title: 'a', body: 'b', url: 'https://evil.example' },
        ]
        const r = sanitizeReminders(list, now)
        expect(r.map(x => x.id)).toEqual(['m-1', 'l-2'])
        expect(r[0]).toMatchObject({ lat: 33, lng: 130, date: '2027-01-01' })
        expect(r[1].url).toBe('/today')
    })
    it('天氣文字', () => {
        expect(weatherLine({ code: 61, min: 2.4, max: 9.2, rain: 70 })).toBe('🌧️ 2°–9°，降雨機率 70%，記得帶傘')
        expect(weatherLine({ code: 0, min: 5, max: 12, rain: 0 })).toBe('☀️ 5°–12°')
        expect(weatherLine(null)).toBe('')
    })
})
