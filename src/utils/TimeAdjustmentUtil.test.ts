import { describe, it, expect } from 'vitest'
import type { Event, Transport } from '../stores/types'
import {
    shiftTime,
    isFixedTimeEvent,
    validateDaySchedule,
    rippleShiftEvents
} from './TimeAdjustmentUtil'

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
    id: overrides.id ?? 'e',
    title: '測試行程',
    location: '',
    category: 'fun',
    time: '09:00',
    cost: 0,
    ...overrides
})

const makeTransport = (overrides: Partial<Transport> = {}): Transport => ({
    type: 'public',
    ...overrides
})

describe('shiftTime', () => {
    it('向後平移分鐘數', () => {
        expect(shiftTime('09:00', 30)).toBe('09:30')
        expect(shiftTime('09:45', 30)).toBe('10:15')
    })

    it('向前平移分鐘數', () => {
        expect(shiftTime('10:15', -30)).toBe('09:45')
    })

    it('跨過午夜時取 24 小時的餘數', () => {
        expect(shiftTime('23:30', 60)).toBe('00:30')
    })
})

describe('isFixedTimeEvent', () => {
    it('航班為固定時間', () => {
        expect(isFixedTimeEvent(makeEvent({ category: 'flight' }))).toBe(true)
    })

    it.each(['fun', 'food', 'shop', 'stay', 'transport'] as const)('%s 類別可彈性調整', category => {
        expect(isFixedTimeEvent(makeEvent({ category }))).toBe(false)
    })
})

describe('validateDaySchedule', () => {
    it('空清單沒有衝突', () => {
        expect(validateDaySchedule([])).toEqual({ transportConflicts: [], eventConflicts: [] })
    })

    it('時間不重疊時沒有衝突', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00', endTime: '10:00' }),
            makeEvent({ id: 'b', time: '10:00', endTime: '11:00' })
        ]
        expect(validateDaySchedule(events)).toEqual({ transportConflicts: [], eventConflicts: [] })
    })

    it('前一個行程結束晚於下一個開始時，兩者都標記為重疊', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00', endTime: '10:30' }),
            makeEvent({ id: 'b', time: '10:00' })
        ]
        expect(validateDaySchedule(events).eventConflicts).toEqual(['a', 'b'])
    })

    it('未設定結束時間時預設持續 60 分鐘', () => {
        const overlap = [makeEvent({ id: 'a', time: '09:00' }), makeEvent({ id: 'b', time: '09:59' })]
        const ok = [makeEvent({ id: 'a', time: '09:00' }), makeEvent({ id: 'b', time: '10:00' })]
        expect(validateDaySchedule(overlap).eventConflicts).toEqual(['a', 'b'])
        expect(validateDaySchedule(ok).eventConflicts).toEqual([])
    })

    it('下一個行程有交通時，不做直接重疊檢查，改檢查交通出發時間', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00', endTime: '10:30' }),
            makeEvent({
                id: 'b',
                time: '11:00',
                transports: [makeTransport({ dep: '10:00', arr: '10:50' })]
            })
        ]
        const result = validateDaySchedule(events)
        expect(result.eventConflicts).toEqual([])
        // 前一行程 10:30 才結束，但交通 10:00 就出發 -> 趕不上
        expect(result.transportConflicts).toEqual(['b'])
    })

    it('交通在前一行程結束後出發時沒有衝突', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00', endTime: '10:00' }),
            makeEvent({
                id: 'b',
                time: '11:00',
                transports: [makeTransport({ dep: '10:10', arr: '10:50' })]
            })
        ]
        expect(validateDaySchedule(events).transportConflicts).toEqual([])
    })

    it('最後一段交通抵達晚於行程開始時標記為晚到', () => {
        const events = [
            makeEvent({
                id: 'a',
                time: '10:00',
                transports: [
                    makeTransport({ dep: '09:00', arr: '09:30' }),
                    makeTransport({ dep: '09:40', arr: '10:15' })
                ]
            })
        ]
        expect(validateDaySchedule(events).transportConflicts).toEqual(['a'])
    })

    it('同一行程同時趕不上與晚到時只回報一次', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00', endTime: '10:30' }),
            makeEvent({
                id: 'b',
                time: '11:00',
                transports: [makeTransport({ dep: '10:00', arr: '11:30' })]
            })
        ]
        expect(validateDaySchedule(events).transportConflicts).toEqual(['b'])
    })

    it('沒有 id 的行程不會出現在結果中', () => {
        const events = [
            makeEvent({ id: undefined, time: '09:00', endTime: '10:30' }),
            makeEvent({ id: 'b', time: '10:00' })
        ]
        // makeEvent 以 ?? 處理預設值，這裡明確移除 id
        delete events[0].id
        expect(validateDaySchedule(events).eventConflicts).toEqual(['b'])
    })
})

describe('rippleShiftEvents', () => {
    const baseDay = (): Event[] => [
        makeEvent({ id: 'a', time: '09:00', endTime: '10:00' }),
        makeEvent({ id: 'b', time: '10:30', endTime: '11:30' }),
        makeEvent({ id: 'c', time: '12:00' })
    ]

    it('時間沒變時回傳同一個陣列', () => {
        const events = baseDay()
        expect(rippleShiftEvents(events, 0, '09:00')).toBe(events)
    })

    it('變更的行程與後續行程都平移相同分鐘數', () => {
        const result = rippleShiftEvents(baseDay(), 0, '09:30')
        expect(result.map(e => [e.time, e.endTime])).toEqual([
            ['09:30', '10:30'],
            ['11:00', '12:00'],
            ['12:30', undefined]
        ])
    })

    it('只影響變更位置之後的行程', () => {
        const result = rippleShiftEvents(baseDay(), 1, '10:00')
        expect(result.map(e => e.time)).toEqual(['09:00', '10:00', '11:30'])
    })

    it('不會修改原本的陣列', () => {
        const events = baseDay()
        const snapshot = JSON.parse(JSON.stringify(events))
        rippleShiftEvents(events, 0, '10:00')
        expect(events).toEqual(snapshot)
    })

    it('遇到航班時停止連動，航班及其後的行程都不動', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00' }),
            makeEvent({ id: 'b', time: '10:00' }),
            makeEvent({ id: 'f', time: '13:00', category: 'flight' }),
            makeEvent({ id: 'd', time: '18:00' })
        ]
        const result = rippleShiftEvents(events, 0, '09:15')
        expect(result.map(e => e.time)).toEqual(['09:15', '10:15', '13:00', '18:00'])
    })

    it('步行、開車、計程車的交通時間跟著平移，大眾運輸維持原班次', () => {
        const events = [
            makeEvent({ id: 'a', time: '09:00' }),
            makeEvent({
                id: 'b',
                time: '10:00',
                transports: [
                    makeTransport({ type: 'walk', dep: '09:40', arr: '09:55' }),
                    makeTransport({ type: 'public', dep: '09:30', arr: '09:50' }),
                    makeTransport({ type: 'taxi', dep: '09:45' })
                ]
            })
        ]
        const result = rippleShiftEvents(events, 0, '09:20')
        expect(result[1].transports).toEqual([
            { type: 'walk', dep: '10:00', arr: '10:15' },
            { type: 'public', dep: '09:30', arr: '09:50' },
            { type: 'taxi', dep: '10:05' }
        ])
    })

    it('也能往前平移', () => {
        const result = rippleShiftEvents(baseDay(), 0, '08:00')
        expect(result.map(e => e.time)).toEqual(['08:00', '09:30', '11:00'])
    })
})
