import { describe, it, expect } from 'vitest'
import { dailyRecomputeDue, sanitizeReminders, sanitizeSubscription, tripFromDocs, weatherLine } from '../pushCore.js'

describe('旅途提醒（伺服器）', () => {
    it('訂閱只接受 https 端點與正確金鑰', () => {
        const ok = { endpoint: 'https://fcm.googleapis.com/fcm/send/abcdef123', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }
        expect(sanitizeSubscription(ok)).toEqual(ok)
        expect(sanitizeSubscription({ ...ok, endpoint: 'http://evil' })).toBeNull()
        for (const good of ['https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://web.push.apple.com/QAbcdefgh', 'https://wns2-by3p.notify.windows.com/w/?token=abc']) {
            expect(sanitizeSubscription({ ...ok, endpoint: good }), good).not.toBeNull()
        }
        for (const bad of ['https://push.example.com/abcdefghijk', 'https://fcm.googleapis.com.example.com/abcdef', 'https://fcm.googleapis.com:8443/abcdef', 'https://evilpush.apple.com.tw/abcdef']) {
            expect(sanitizeSubscription({ ...ok, endpoint: bad }), bad).toBeNull()
        }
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
    it('新種類的提醒也收；回顧與預訂總表的網址可以用', () => {
        const now = Date.UTC(2027, 0, 1)
        const list = ['checkout', 'lastTrain', 'reserve', 'deadline', 'recap'].map((kind, i) => ({ id: `x${i}`, kind, at: now + 1000, title: 't', body: 'b', url: i === 4 ? '/recap' : '/?bookings=cancel' }))
        expect(sanitizeReminders(list, now).map(r => r.url)).toEqual(['/?bookings=cancel', '/?bookings=cancel', '/?bookings=cancel', '/?bookings=cancel', '/recap'])
    })
    it('每天重排：台灣 3 點那一小時、今天還沒跑過才跑', () => {
        const at3 = Date.UTC(2027, 0, 4, 19, 5) // 台灣 1/5 03:05
        expect(dailyRecomputeDue(at3, '2027-01-04')).toBe('2027-01-05')
        expect(dailyRecomputeDue(at3, '2027-01-05')).toBeNull()
        expect(dailyRecomputeDue(Date.UTC(2027, 0, 4, 20, 5), '2027-01-04')).toBeNull()
    })
    it('雲端文件組回行程：每天依 _i 排好', () => {
        const t = tripFromDocs(
            { title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp' } }, memberIds: ['a', 'b'] },
            [{ _i: 1, dateStr: '1/5', events: [{ title: 'B' }], lastTrain: { time: '23:41' } }, { _i: 0, dateStr: '1/4', events: [{ title: 'A' }] }],
        )
        expect(t).toMatchObject({ title: '九州', startDate: '2027-01-04', destinationId: 'jp', memberIds: ['a', 'b'] })
        expect(t.days.map(d => d.events[0].title)).toEqual(['A', 'B'])
        expect(t.days[1].lastTrain).toEqual({ time: '23:41' })
    })
})
