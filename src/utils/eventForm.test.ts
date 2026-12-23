import { describe, it, expect } from 'vitest'
import type { Day, Event, Transport } from '../stores/types'
import {
    applyAiTransportSuggestion,
    fillSegmentTimes,
    calcTransportDuration,
    convertAmount,
    createEmptyEventForm,
    findPreviousStop,
    formatMoney,
    parseLatLngFromMapsUrl,
    parseMoneyInput,
    prepareEventForm,
    sumTransportCost
} from './eventForm'

const ev = (o: Partial<Event>): Event => ({ title: '', location: '', category: 'fun', time: '09:00', cost: 0, ...o })

describe('createEmptyEventForm / prepareEventForm', () => {
    it('空白表單帶入預設幣別與一段大眾運輸', () => {
        const form = createEmptyEventForm('TWD')
        expect(form.currency).toBe('TWD')
        expect(form.transports).toEqual([{ type: 'public', line: '', company: '', direction: '', dep: '', cost: 0 }])
    })

    it('既有行程補齊預設值且不影響原物件', () => {
        const source = ev({ id: 'a', lat: 0, transports: [{ type: 'walk' }] })
        const form = prepareEventForm(source, 'JPY')
        expect(form).toMatchObject({ id: 'a', currency: 'JPY', discounts: [], linkedGuide: undefined, lat: undefined })
        expect(form.stayInfo).toEqual({ startDate: '', endDate: '', checkIn: '', checkOut: '', notes: '' })
        form.transports![0].type = 'taxi'
        expect(source.transports![0].type).toBe('walk')
    })

    it('舊版單一 transport 欄位轉成陣列', () => {
        const form = prepareEventForm({ ...ev({}), transport: { type: 'ferry' } } as any, 'JPY')
        expect(form.transports).toEqual([{ type: 'ferry' }])
    })

    it('航班與交通類別至少有一段交通', () => {
        expect(prepareEventForm(ev({ category: 'flight' }), 'JPY').transports?.[0].type).toBe('flight')
        expect(prepareEventForm(ev({ category: 'transport' }), 'JPY').transports?.[0].type).toBe('public')
        expect(prepareEventForm(ev({ category: 'food' }), 'JPY').transports).toEqual([])
    })
})

describe('交通計算', () => {
    it('sumTransportCost 忽略未填費用', () => {
        expect(sumTransportCost([{ type: 'walk' }, { type: 'public', cost: 200 }, { type: 'taxi', cost: 1500 }])).toBe(1700)
        expect(sumTransportCost()).toBe(0)
    })

    it('calcTransportDuration 抵達早於出發時視為隔天', () => {
        expect(calcTransportDuration('09:00', '09:45')).toBe(45)
        expect(calcTransportDuration('23:30', '00:15')).toBe(45)
    })
})

describe('findPreviousStop', () => {
    const days: Day[] = [
        { dateStr: 'd1', events: [ev({ id: 'x', location: '飯店', time: '20:00' })] },
        { dateStr: 'd2', events: [ev({ id: 'a', location: '車站', time: '09:00', endTime: '09:30' }), ev({ id: 'b', location: '城堡', time: '11:00' })] },
        { dateStr: 'd3', events: [] }
    ]

    it('編輯時取同一天的前一個行程，優先用結束時間', () => {
        expect(findPreviousStop(days, 1, false, 'b')).toEqual({ location: '車站', time: '09:30' })
    })

    it('當天第一個行程往前一天最後一個找', () => {
        expect(findPreviousStop(days, 1, false, 'a')).toEqual({ location: '飯店', time: '20:00' })
    })

    it('新增時視為排在當天最後', () => {
        expect(findPreviousStop(days, 1, true)).toEqual({ location: '城堡', time: '11:00' })
        expect(findPreviousStop(days, 2, true)).toEqual({ location: '城堡', time: '11:00' })
    })

    it('第一天第一個行程沒有上一站', () => {
        expect(findPreviousStop(days, 0, false, 'x')).toBeNull()
    })
})

describe('parseLatLngFromMapsUrl', () => {
    it.each([
        ['https://www.google.com/maps/place/x/@33.5902,130.4207,17z', 33.5902, 130.4207],
        ['https://www.google.com/maps/search/35.6812,139.7671', 35.6812, 139.7671],
        ['https://www.google.com/maps/search/?api=1&query=-33.8688,151.2093', -33.8688, 151.2093],
        ['https://www.google.com/maps/place/x/data=!3d35.681236!4d139.767125', 35.681236, 139.767125]
    ])('%s', (url, lat, lng) => {
        expect(parseLatLngFromMapsUrl(url)).toEqual({ lat, lng })
    })

    it('無法解析時回傳 null', () => {
        expect(parseLatLngFromMapsUrl('https://maps.app.goo.gl/abc')).toBeNull()
        expect(parseLatLngFromMapsUrl('')).toBeNull()
    })
})

describe('applyAiTransportSuggestion', () => {
    it('多段轉乘取代指定段並補算抵達時間', () => {
        const transports: Transport[] = [{ type: 'walk' }, { type: 'public' }, { type: 'taxi' }]
        applyAiTransportSuggestion(transports, 1, {
            segments: [
                { type: 'public', dep: '09:50', duration: 15, cost: 260, line: '機場線' },
                { type: 'walk', dep: '10:05', arr: '10:10', duration: 5 }
            ]
        })
        expect(transports.map(t => t.type)).toEqual(['walk', 'public', 'walk', 'taxi'])
        expect(transports[1]).toMatchObject({ arr: '10:05', line: '機場線', company: '', cost: 260 })
        expect(transports[2]).toMatchObject({ arr: '10:10' })
    })

    it('走路、公車、走路：公車的抵達時間用下一段走路往回推', () => {
        const transports: Transport[] = [{ type: 'public' }]
        applyAiTransportSuggestion(transports, 0, {
            segments: [
                { type: 'walk', dep: '10:38', duration: 8 },
                { type: 'public', dep: '10:46', line: '野北・二見ヶ浦線', cost: 200 },
                { type: 'walk', arr: '11:27', duration: 28 }
            ]
        })
        expect(transports.map(t => [t.dep, t.arr, t.duration])).toEqual([
            ['10:38', '10:46', 8], ['10:46', '10:59', 13], ['10:59', '11:27', 28]
        ])
    })

    it('補時間：跨午夜算對；要等車的上車時間和不夠資料的不亂猜', () => {
        const times = (list: Parameters<typeof fillSegmentTimes>[0]) => fillSegmentTimes(list).map(s => [s.dep || '', s.arr || ''])
        expect(times([{ type: 'public', dep: '23:40' }, { type: 'walk', arr: '00:05', duration: 10 }])).toEqual([['23:40', '23:55'], ['23:55', '00:05']])
        expect(times([{ type: 'walk', dep: '10:00', duration: 5 }, { type: 'public' }])).toEqual([['10:00', '10:05'], ['', '']])
        expect(times([{ type: 'public', dep: '10:00' }, { type: 'public', dep: '10:30', arr: '10:40' }])).toEqual([['10:00', ''], ['10:30', '10:40']])
    })

    it('單段回應就地更新並補算抵達時間', () => {
        const transports: Transport[] = [{ type: 'walk', company: '保留' }]
        applyAiTransportSuggestion(transports, 0, { type: 'express', dep: '23:50', duration: 20, cost: 2000 })
        expect(transports[0]).toEqual({ type: 'express', company: '保留', dep: '23:50', duration: 20, cost: 2000, arr: '00:10' })
    })

    it('沒有可用資料時不動作', () => {
        const transports: Transport[] = [{ type: 'walk' }]
        applyAiTransportSuggestion(transports, 0, { segments: [], reasoning: '無' })
        expect(transports).toEqual([{ type: 'walk' }])
    })
})

describe('金額', () => {
    it('formatMoney / parseMoneyInput', () => {
        expect(formatMoney(1200, '¥')).toBe('¥ 1,200')
        expect(formatMoney(undefined)).toBe('')
        expect(parseMoneyInput('NT$ 1,234.5')).toBe(1234.5)
        expect(parseMoneyInput('abc')).toBe(0)
    })

    it('convertAmount 以日圓為基準換算', () => {
        const currencies = { JPY: { name: '', symbol: '¥', rate: 1 }, TWD: { name: '', symbol: 'NT$', rate: 0.22 } }
        expect(convertAmount(1000, 'JPY', 'TWD', currencies)).toBeCloseTo(220)
        expect(convertAmount(220, 'TWD', 'JPY', currencies)).toBeCloseTo(1000)
    })
})
