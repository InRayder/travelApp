import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { aiCheck, aiCheckPrompt, distanceKm, localChecks, matchAiIssues, settleDay, shiftedEvent } from '../tripCheck'
import type { Day, Event } from '../../stores/types'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'

const ev = (id: string, time: string, extra: Partial<Event> = {}): Event => ({ id, title: id, time, location: id, category: 'fun', cost: 0, ...extra })
const day = (...events: Event[]): Day => ({ dateStr: '1/4', events } as Day)

beforeEach(() => proxyGenerate.mockReset())

describe('行程體檢', () => {
    it('時間重疊：建議改到上一站結束加交通時間', () => {
        const [i] = localChecks([day(ev('A', '10:00', { endTime: '12:00' }), ev('B', '11:30', { transports: [{ type: 'public', duration: 22 }] }))])
        expect(i).toMatchObject({ kind: 'overlap', level: 'warn', eventId: 'B', fix: { kind: 'shift', time: '12:25' } })
    })

    it('交通來不及：上一站結束＋移動時間晚於這站開始', () => {
        const [i] = localChecks([day(ev('A', '10:00', { endTime: '11:00' }), ev('B', '11:15', { transports: [{ type: 'public', dep: '11:00', arr: '11:40' }] }))])
        expect(i).toMatchObject({ kind: 'tight', fix: { time: '11:40' } })
        expect(i.detail).toContain('晚 25 分鐘')
    })

    it('沒填結束時間不亂猜；時間夠就沒事', () => {
        expect(localChecks([day(ev('A', '10:00'), ev('B', '10:10'))])).toEqual([])
        expect(localChecks([day(ev('A', '10:00', { endTime: '11:00' }), ev('B', '11:30', { transports: [{ type: 'walk', duration: 10 }] }))])).toEqual([])
    })

    it('走太遠：用座標估，建議改搭車', () => {
        const a = ev('A', '10:00', { lat: 33.59, lng: 130.40 })
        const b = ev('B', '13:00', { lat: 33.59, lng: 130.44, transports: [{ type: 'walk' }] })
        expect(distanceKm(a, b)).toBeCloseTo(3.7, 1)
        const [i] = localChecks([day(a, b)])
        expect(i).toMatchObject({ kind: 'walk', fix: { kind: 'transport', type: 'public' } })
    })

    it('太早、太晚、太滿、沒排午餐', () => {
        const kinds = localChecks([day(ev('早', '06:00'), ev('晚', '23:00')), day(...Array.from({ length: 9 }, (_, i) => ev(`s${i}`, `${String(9 + i).padStart(2, '0')}:00`)))]).map(i => i.kind)
        expect(kinds).toEqual(expect.arrayContaining(['early', 'late', 'packed', 'meal']))
        expect(localChecks([day(ev('飯店', '23:30', { category: 'stay' }))])).toEqual([])
    })

    it('範例行程不會一堆誤報', () => {
        const warns = localChecks(EXAMPLE_TRIP.days as Day[]).filter(i => i.level === 'warn')
        expect(warns.length).toBeLessThanOrEqual(1)
    })

    it('改時間連交通時刻一起挪', () => {
        expect(shiftedEvent(ev('B', '11:30', { endTime: '12:00', transports: [{ type: 'public', dep: '11:00', arr: '11:25' }] }), '12:00'))
            .toEqual({ time: '12:00', endTime: '12:30', transports: [{ type: 'public', dep: '11:30', arr: '11:55' }] })
    })

    it('AI 檢查：附星期、對回站點、公休給「移到備案」、有建議時間給「改時間」', async () => {
        const days = [day(ev('九州國立博物館', '10:00'), ev('一蘭', '12:00', { category: 'food' })), day(ev('海地獄', '09:00'))]
        const prompt = aiCheckPrompt(days, '2027-01-04', '九州')
        expect(prompt).toContain('第 1 天 2027/1/4（週一）')
        expect(prompt).toContain('- 10:00 九州國立博物館')
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ issues: [
            { day: 1, title: '九州國立博物館', kind: 'closed', message: '週一休館' },
            { day: 2, title: '海地獄', kind: 'hours', message: '8:00 開門', suggestTime: '09:30' },
            { day: 2, title: '不存在', kind: 'other', message: 'x' },
        ] }) })
        const r = await aiCheck(days, { startDate: '2027-01-04', place: '九州', config: { enableGoogleSearch: false } })
        expect(r).toHaveLength(2)
        expect(r[0]).toMatchObject({ dayIndex: 0, eventId: '九州國立博物館', kind: 'closed', fix: { kind: 'backup' } })
        expect(r[1]).toMatchObject({ dayIndex: 1, fix: { kind: 'shift', time: '09:30' } })
        expect(matchAiIssues({ issues: [{ day: 9, title: 'x', kind: 'closed', message: '' }] }, days)).toEqual([])
    })
})

describe('AI 排好的行程交出前先過體檢', () => {
    const pub = (duration: number) => ({ transports: [{ type: 'public' as const, duration, dep: '', arr: '' }] })
    const t = (time: string, duration: number) => ({ transports: [{ type: 'public' as const, duration, dep: addMin(time, -duration), arr: time }] })
    const addMin = (time: string, m: number) => { const v = Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + m; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}` }

    it('截圖的情況：上一站結束就接下一站，修完體檢沒有來不及到', () => {
        const input = [
            ev('領車', '12:00', { endTime: '12:20' }),
            ev('櫻之馬場', '12:20', { endTime: '13:30', category: 'food', ...t('12:20', 35) }),
            ev('熊本城', '13:30', { endTime: '16:00', ...t('13:30', 10) }),
            ev('飯店', '16:00', { endTime: '16:30', ...t('16:00', 15) }),
        ]
        expect(localChecks([day(...input)]).filter(i => i.level === 'warn')).toHaveLength(3)
        const { events, adjusted } = settleDay(input)
        expect(adjusted).toBeGreaterThan(0)
        expect(localChecks([day(...events)]).filter(i => i.level === 'warn')).toEqual([])
        // 交通時刻跟著站點一起動
        const b = events.find(e => e.id === '櫻之馬場')!
        expect(b.transports![0].arr).toBe(b.time)
    })

    it('先縮上一站，夠了就不往後挪', () => {
        const { events } = settleDay([ev('A', '10:00', { endTime: '12:00' }), ev('B', '12:00', { endTime: '13:00', ...pub(20) })])
        expect(events[0].endTime).toBe('11:40')
        expect(events[1].time).toBe('12:00')
    })

    it('縮到 2/3 還不夠就往後挪，後面的站也先縮再順延', () => {
        const { events } = settleDay([
            ev('A', '10:00', { endTime: '11:00' }),
            ev('B', '11:00', { endTime: '12:00', ...pub(60) }),
            ev('C', '12:00', { endTime: '13:00', ...pub(10) }),
        ])
        expect(events[0].endTime).toBe('10:40')
        expect(events[1]).toMatchObject({ time: '11:40', endTime: '12:20' })
        expect(events[2]).toMatchObject({ time: '12:30', endTime: '13:30' })
        expect(localChecks([day(...events)])).toEqual([])
    })

    it('航班不動，只縮上一站', () => {
        const { events } = settleDay([ev('A', '13:00', { endTime: '15:00' }), ev('F', '15:30', { category: 'flight', ...pub(60) })])
        expect(events[1].time).toBe('15:30')
        expect(events[0].endTime).toBe('14:30')
    })

    it('走路太久改搭車；時間夠的不動', () => {
        const ok = [ev('A', '10:00', { endTime: '11:00' }), ev('B', '11:30', { transports: [{ type: 'walk', duration: 10 }] })]
        expect(settleDay(ok)).toMatchObject({ adjusted: 0, events: ok })
        const { events } = settleDay([ev('A', '10:00', { endTime: '11:00' }), ev('B', '12:00', { transports: [{ type: 'walk', duration: 40 }] })])
        expect(events[1].transports![0].type).toBe('public')
        expect(localChecks([day(...events)])).toEqual([])
    })
})

