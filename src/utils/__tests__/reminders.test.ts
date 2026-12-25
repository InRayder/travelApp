import { describe, it, expect } from 'vitest'
import { buildReminders, DEFAULT_PREFS, destinationTimeZone, normalizePrefs, zonedToUtc } from '../reminders'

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
        expect(r.map(x => x.kind)).toEqual(['morning', 'leave', 'leave', 'evening', 'recap'])
        expect(r[0]).toMatchObject({ body: '第一站 09:17 由布院之森，共 2 站。有要退稅的，託運行李前先辦', lat: 33.26, date: '2027-01-04' })
        expect(new Date(r[1].at).toISOString()).toBe('2027-01-04T00:02:00.000Z')
        expect(r[1].body).toBe('下一站：由布院之森（特急 由布院之森 09:17）')
        const later = buildReminders(days, '2027-01-04', 'Asia/Tokyo', DEFAULT_PREFS, Date.UTC(2027, 0, 4, 2))
        expect(later.map(x => x.kind)).toEqual(['leave', 'evening', 'recap'])
    })
    it('日本回國前一晚和當天早上提醒退稅，其他國家不會', () => {
        const days = ['1/6', '1/7', '1/8'].map(d => ({ dateStr: d, events: [{ title: '博多', time: '10:00' }] })) as never
        const taxed = (tz: string) => buildReminders(days, '2027-01-06', tz, DEFAULT_PREFS, Date.UTC(2026, 11, 20))
            .filter(x => x.body.includes('退稅')).map(x => `${x.kind} ${new Date(x.at).toISOString()}`)
        expect(taxed('Asia/Tokyo')).toEqual(['evening 2027-01-07T12:30:00.000Z', 'morning 2027-01-07T22:30:00.000Z'])
        expect(taxed('Asia/Seoul')).toEqual([])
    })
    it('可以關掉某種提醒', () => {
        const days = [{ dateStr: '1/4', events: [{ title: 'A', time: '10:00' }] }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', { ...DEFAULT_PREFS, morning: false, evening: false, recap: false }, Date.UTC(2026, 11, 1))
        expect(r.map(x => x.kind)).toEqual(['leave'])
    })

    const NOW = Date.UTC(2026, 11, 20)
    const only = (kind: keyof typeof DEFAULT_PREFS) => Object.fromEntries(Object.entries(DEFAULT_PREFS).map(([k, v]) => [k, typeof v === 'boolean' ? k === kind : v])) as typeof DEFAULT_PREFS

    it('退房：退房前 45 分鐘，同一間住宿只提醒一次；沒填時間 09:30', () => {
        const stay = { title: '博多站前飯店', category: 'stay', time: '20:00', stayInfo: { startDate: '2027-01-04', endDate: '2027-01-06', checkIn: '15:00', checkOut: '10:00' } }
        const days = [{ dateStr: '1/4', events: [stay] }, { dateStr: '1/5', events: [stay] }, { dateStr: '1/6', events: [] }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', only('checkout'), NOW)
        expect(r).toHaveLength(1)
        expect(new Date(r[0].at).toISOString()).toBe('2027-01-06T00:15:00.000Z')
        expect(r[0]).toMatchObject({ kind: 'checkout', title: '10:00 退房' })
        expect(r[0].body).toContain('博多站前飯店')
        const noTime = [{ dateStr: '1/4', events: [{ ...stay, stayInfo: { ...stay.stayInfo, checkOut: '' } }] }] as never
        expect(new Date(buildReminders(noTime, '2027-01-04', 'Asia/Tokyo', only('checkout'), NOW)[0].at).toISOString()).toBe('2027-01-06T00:30:00.000Z')
    })

    it('末班車：回住宿那段交通的班次表最晚一班前 40 分鐘；過午夜的算深夜；沒班次不提醒', () => {
        const back = (schedules?: object[]) => ({ title: '飯店', category: 'stay', time: '22:30', transports: [{ type: 'public', line: '地下鐵空港線', dep: '22:30', schedules }] })
        const days = [
            { dateStr: '1/4', events: [{ title: '屋台', category: 'food', time: '19:00' }, back([{ dep: '23:10' }, { dep: '23:41' }])] },
            { dateStr: '1/5', events: [back([{ dep: '00:12' }])] },
            { dateStr: '1/6', events: [back()] },
        ] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', only('lastTrain'), NOW)
        expect(r.map(x => x.title)).toEqual(['末班車 23:41', '末班車 00:12'])
        expect(r[0].body).toBe('回飯店的末班 23:41（地下鐵空港線），40 分鐘後')
        expect(new Date(r[0].at).toISOString()).toBe('2027-01-04T14:01:00.000Z')
        // 1/5 的 00:12 是 1/6 凌晨，提醒在 1/5 23:32
        expect(new Date(r[1].at).toISOString()).toBe('2027-01-05T14:32:00.000Z')
    })

    it('末班車：「今天」頁存的末班優先', () => {
        const days = [{ dateStr: '1/4', lastTrain: { time: '23:41', line: '地下鐵空港線', from: '天神' }, events: [] }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', only('lastTrain'), NOW)
        expect(r).toHaveLength(1)
        expect(r[0].body).toBe('回住宿的末班 23:41（地下鐵空港線・天神上車），40 分鐘後')
        expect(new Date(r[0].at).toISOString()).toBe('2027-01-04T14:01:00.000Z')
    })

    it('預約：已訂、有時間的餐廳，前一天 20:00 與 1 小時前；住宿與待訂不算', () => {
        const days = [
            { dateStr: '1/4', events: [] },
            { dateStr: '1/5', events: [
                { title: '一蘭本店', category: 'food', time: '18:30', booking: { status: 'booked', code: 'AB12' } },
                { title: '牛腸鍋', category: 'food', time: '20:00', booking: { status: 'todo' } },
                { title: '飯店', category: 'stay', time: '21:00', booking: { status: 'booked' } },
            ] },
        ] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', only('reserve'), NOW)
        expect(r.map(x => x.body)).toEqual(['明天 18:30 預約：一蘭本店（確認碼 AB12）', '18:30 一蘭本店（確認碼 AB12）'])
        expect(new Date(r[0].at).toISOString()).toBe('2027-01-04T11:00:00.000Z')
        expect(new Date(r[1].at).toISOString()).toBe('2027-01-05T08:30:00.000Z')
    })

    it('預訂期限：前 3 天、前 1 天 09:00（家裡時區），點開到預訂總表', () => {
        const days = [{ dateStr: '1/4', events: [
            { title: '由布院旅館', category: 'stay', time: '15:00', booking: { status: 'booked', freeCancelUntil: '2027-01-01' } },
            { title: '牛腸鍋', category: 'food', time: '19:00', booking: { status: 'todo', deadline: '2026-12-28' } },
        ] }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', only('deadline'), NOW, { homeZone: 'Asia/Taipei' })
        expect(r.map(x => [new Date(x.at).toISOString(), x.title, x.body, x.url])).toEqual([
            ['2026-12-25T01:00:00.000Z', '預訂期限：剩 3 天', '「牛腸鍋」還沒訂，12/28 截止', '/?bookings=todo'],
            ['2026-12-27T01:00:00.000Z', '預訂期限：明天', '「牛腸鍋」還沒訂，12/28 截止', '/?bookings=todo'],
            ['2026-12-29T01:00:00.000Z', '預訂期限：剩 3 天', '「由布院旅館」1/1 前可免費取消', '/?bookings=cancel'],
            ['2026-12-31T01:00:00.000Z', '預訂期限：明天', '「由布院旅館」1/1 前可免費取消', '/?bookings=cancel'],
        ])
    })

    it('回顧：回國隔天 20:00（台灣）', () => {
        const days = [{ dateStr: '1/4', events: [] }, { dateStr: '1/5', events: [] }] as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', only('recap'), NOW, { title: '九州冬季', homeZone: 'Asia/Taipei' })
        expect(r).toHaveLength(1)
        expect(r[0]).toMatchObject({ kind: 'recap', url: '/recap', body: '「九州冬季」2 天的回顧做好了，來看看' })
        expect(new Date(r[0].at).toISOString()).toBe('2027-01-06T12:00:00.000Z')
    })

    it('只排 60 天內、最多 200 則；偏好缺欄位用預設', () => {
        const days = Array.from({ length: 120 }, (_, i) => ({ dateStr: `${i}`, events: [{ title: 'A', time: '10:00' }, { title: 'B', time: '14:00' }] })) as never
        const r = buildReminders(days, '2027-01-04', 'Asia/Tokyo', { morning: true } as never, NOW)
        expect(r.length).toBeLessThanOrEqual(200)
        expect(Math.max(...r.map(x => x.at))).toBeLessThanOrEqual(NOW + 60 * 86400_000)
        expect(normalizePrefs({ leaveMinutes: 999, recap: false })).toMatchObject({ leaveMinutes: 15, recap: false, checkout: true })
    })
})
