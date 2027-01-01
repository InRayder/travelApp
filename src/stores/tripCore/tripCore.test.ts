import { describe, it, expect } from 'vitest'
import { formatDayDateStr, recalculateDayStrings, sortEventsByTime } from './dates'
import { createDefaultChecklists, createDefaultSettings } from './defaults'
import { normalizeSavedTrip, parseImportJson, sanitizeImportedTrip } from './migrations'
import type { Day, Event } from '../types'

const ev = (o: Partial<Event>): Event => ({ title: '', location: '', category: 'fun', time: '09:00', cost: 0, ...o })

describe('dates', () => {
    it('formatDayDateStr 跨月與跨年', () => {
        expect(formatDayDateStr('2026-01-31', 0)).toBe('1/31 (Sat)')
        expect(formatDayDateStr('2026-01-31', 1)).toBe('2/1 (Sun)')
        expect(formatDayDateStr('2026-12-31', 1)).toBe('1/1 (Fri)')
    })

    it('recalculateDayStrings 與 sortEventsByTime', () => {
        const days: Day[] = [{ dateStr: '', events: [ev({ time: '12:00' }), ev({ time: '08:00' })] }, { dateStr: '', events: [] }]
        recalculateDayStrings(days, '2026-03-01')
        sortEventsByTime(days[0].events)
        expect(days.map(d => d.dateStr)).toEqual(['3/1 (Sun)', '3/2 (Mon)'])
        expect(days[0].events.map(e => e.time)).toEqual(['08:00', '12:00'])
    })
})

describe('defaults', () => {
    it('每次回傳新的物件', () => {
        const a = createDefaultChecklists()
        a[0].items[0].checked = true
        expect(createDefaultChecklists()[0].items[0].checked).toBe(false)
        expect(createDefaultSettings('k', 'm').aiSettings).toEqual({ apiKey: 'k', model: 'm' })
    })
})

describe('normalizeSavedTrip', () => {
    it('備案中的舊版 flightInfo 也會被遷移', () => {
        const result = normalizeSavedTrip({
            days: [],
            backups: [{ ...ev({ category: 'flight' }), flightInfo: { flightNo: 'X1', dep: 'A', arr: 'B', depTime: '1', arrTime: '2' } }]
        })
        expect(result.backups[0].id).toBeTruthy()
        expect(result.backups[0].transports?.[0]).toMatchObject({ type: 'flight', flightNo: 'X1' })
        expect((result.backups[0] as any).flightInfo).toBeUndefined()
    })

    it('沒有幣別資料時回傳 undefined，讓 store 沿用現值', () => {
        expect(normalizeSavedTrip({ days: [] }).currencies).toBeUndefined()
        expect(normalizeSavedTrip({ days: [], currencies: {} }).currencies).toBeUndefined()
        expect(normalizeSavedTrip({ days: [], settings: {} }).settings.currency).toBe('JPY')
    })

    it('少了時間、地點或行程點的，補上空的，畫面才不會壞掉', () => {
        const { days, backups } = normalizeSavedTrip({ startDate: '2027-01-05', days: [{ events: [{ title: '甲' }, { title: '乙', time: '08:00' }] }, {}], backups: [{ title: '丙' }] })
        expect(days[0].events.map(e => [e.title, e.time, e.location, e.category])).toEqual([['甲', '', '', 'fun'], ['乙', '08:00', '', 'fun']])
        expect(days[1]).toEqual({ events: [], dateStr: '1/6 (Wed)' })
        expect(backups[0].time).toBe('')
    })

    it('不會修改範例行程本身', () => {
        const a = normalizeSavedTrip({})
        a.days[0].events[0].title = '被改掉'
        expect(normalizeSavedTrip({}).days[0].events[0].title).not.toBe('被改掉')
    })
})

describe('匯入', () => {
    it('parseImportJson 支援雙重字串化，錯誤時丟出例外', () => {
        expect(parseImportJson('{"a":1}')).toEqual({ a: 1 })
        expect(parseImportJson(JSON.stringify('{"a":1}'))).toEqual({ a: 1 })
        expect(() => parseImportJson('x')).toThrow()
    })

    it('sanitizeImportedTrip 補上航班交通與 id，沒有 days 時不動作', () => {
        const data = { days: [{ events: [ev({ category: 'flight', time: '07:00' })] }] }
        sanitizeImportedTrip(data)
        expect(data.days[0].events[0].transports?.[0]).toMatchObject({ type: 'flight', dep: '07:00', arr: '07:00' })
        expect(data.days[0].events[0].id).toBeTruthy()
        expect(() => sanitizeImportedTrip({})).not.toThrow()
        const bare: any = { days: [{ events: [{ title: '甲' }] }, {}] }
        sanitizeImportedTrip(bare)
        expect(bare.days[0].events[0]).toMatchObject({ time: '', location: '' })
        expect(bare.days[1].events).toEqual([])
    })
})
