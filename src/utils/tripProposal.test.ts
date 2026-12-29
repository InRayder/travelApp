import { describe, expect, it } from 'vitest'
import type { ChecklistCategory, Day, Event, Guide } from '../stores/types'
import { applyChanges, viewChange, type ProposalChange } from './tripProposal'

const ev = (id: string, title: string, time: string, more: Partial<Event> = {}): Event => ({ id, title, time, location: '', category: 'fun', cost: 0, ...more })
const trip = () => ({
    startDate: '2027-01-04',
    days: [
        { dateStr: '', events: [ev('a', '門司港', '10:00', { endTime: '11:30', duration: 90, location: '北九州市', lat: 1, lng: 2, mapUrl: 'm', kind: 'museum' as any, cost: 500, transports: [{ type: 'walk' }] }), ev('b', '午餐', '12:00')] },
        { dateStr: '', events: [ev('h', '飯店', '18:00', { category: 'stay', stayInfo: { startDate: '2027-01-05', endDate: '2027-01-06', checkIn: '15:00', checkOut: '11:00' } })] },
    ] as Day[],
    backups: [] as Event[],
    attractionGuides: {} as Record<string, Guide>,
    checklists: [] as ChecklistCategory[],
})
const before = { id: 'a', title: '門司港', time: '10:00', endTime: '11:30', location: '北九州市', lat: 1, lng: 2, category: 'fun' as const, transports: [{ type: 'walk' as const }] }
const update = (set: any, more = {}): ProposalChange => ({ type: 'update', day: 0, id: 'a', before, set, ...more })

describe('列出 Claude 要改什麼', () => {
    it('只列真的不一樣的', () => {
        expect(viewChange(trip(), update({ title: '門司港', time: '11:00', endTime: '12:30' }, { to: 1 }))).toEqual({
            type: 'update', title: '門司港', day: 0, state: 'ok',
            lines: [{ label: '日期', from: '第 1 天', to: '第 2 天' }, { label: '時間', from: '10:00–11:30', to: '11:00–12:30' }],
        })
        expect(viewChange(trip(), update({ time: '10:00' })).state).toBe('same')
    })

    it('圖釘：補上、移了多遠、換地點會拿掉，都列得出來', () => {
        const lines = (set: any) => viewChange(trip(), update(set)).lines
        expect(lines({ lat: 1.005, lng: 2 })).toEqual([{ label: '圖釘', from: '1, 2', to: '1.005, 2（移約 556 公尺）', map: 'https://www.google.com/maps/search/?api=1&query=1.005%2C%202' }])
        expect(lines({ location: '下關市' })).toEqual([{ label: '地點', from: '北九州市', to: '下關市' }, { label: '圖釘', from: '1, 2', to: '' }])
        expect(viewChange(trip(), update({ lat: 1.000001, lng: 2 })).state).toBe('same')
        const b: ProposalChange = { type: 'update', day: 0, id: 'b', before: { id: 'b', title: '午餐', time: '12:00', location: '', category: 'fun' }, set: { lat: 33.5, lng: 130.4 } }
        expect(viewChange(trip(), b)).toMatchObject({ state: 'ok', lines: [{ label: '圖釘', from: '', to: '33.5, 130.4' }] })
    })

    it('之後被改過、換到別天、不見了、那天沒了，都認得出來', () => {
        const t = trip()
        t.days[0].events[0].location = '門司區'
        expect(viewChange(t, update({ time: '11:00' })).state).toBe('changed')
        t.days[1].events.push(t.days[0].events.shift()!)
        expect(viewChange(t, update({ time: '11:00' }))).toMatchObject({ state: 'changed', day: 1 })
        t.days[1].events.pop()
        expect(viewChange(t, update({ time: '11:00' })).state).toBe('missing')
        expect(viewChange(trip(), update({}, { to: 5 })).state).toBe('noDay')
        expect(viewChange(trip(), { type: 'add', day: 5, set: { title: 'x', time: '09:00' } }).state).toBe('noDay')
    })

    it('舊資料沒有 id：用當天的名稱和時間找', () => {
        const c: ProposalChange = { type: 'remove', day: 0, id: '', before: { ...before, id: undefined } }
        expect(viewChange(trip(), c).state).toBe('ok')
        expect(viewChange(trip(), { ...c, before: { ...c.before, time: '09:00' } }).state).toBe('missing')
    })
})

describe('套用', () => {
    it('改時間：長度跟著算，花費和交通不動；原本的行程不會被改到', () => {
        const t = trip(), was = JSON.stringify(t), r = applyChanges(t, [update({ time: '23:00', endTime: '00:30' })])
        expect(r.days[0].events[0]).toMatchObject({ time: '23:00', endTime: '00:30', duration: 90, cost: 500, lat: 1, transports: [{ type: 'walk' }] })
        expect(JSON.stringify(t)).toBe(was)
    })

    it('換地點：舊座標、地圖連結、自己選的類型拿掉', () => {
        const e = applyChanges(trip(), [update({ location: '下關市' })]).days[0].events[0]
        expect(e.location).toBe('下關市')
        for (const k of ['lat', 'lng', 'mapUrl', 'kind']) expect(e).not.toHaveProperty(k)
    })

    it('圖釘：直接補上；跟地點一起改時用新的；新加的站也有', () => {
        const pin = { lat: 33.94, lng: 130.96 }
        expect(applyChanges(trip(), [update(pin)]).days[0].events[0]).toMatchObject({ ...pin, mapUrl: 'm', kind: 'museum' })
        const moved = applyChanges(trip(), [update({ location: '下關市', ...pin })]).days[0].events[0]
        expect(moved).toMatchObject({ location: '下關市', ...pin })
        expect(moved).not.toHaveProperty('mapUrl')
        const added = applyChanges(trip(), [{ type: 'add', day: 1, set: { title: '一蘭', time: '12:30', location: '博多', ...pin } }]).days[1].events[1]
        expect(added).toMatchObject(pin)
    })

    it('換到別天：交通清掉，住宿日期跟著移', () => {
        const r = applyChanges(trip(), [
            update({}, { to: 1 }),
            { type: 'update', day: 1, id: 'h', before: { id: 'h', title: '飯店', time: '18:00', location: '', category: 'stay' }, to: 0, set: {} },
        ])
        expect(r.days.map(d => d.events.map(e => e.id))).toEqual([['b', 'h'], ['a']])
        expect(r.days[1].events[0].transports).toEqual([])
        expect(r.days[0].events[1].stayInfo).toMatchObject({ startDate: '2027-01-04', endDate: '2027-01-05' })
    })

    it('加一站有自己的 id；拿掉的放到備案；對不到的跳過', () => {
        const r = applyChanges(trip(), [
            { type: 'add', day: 1, set: { title: '一蘭', time: '12:30', category: 'food' } },
            { type: 'remove', day: 0, id: 'a', before },
            update({ time: '11:00' }),
        ])
        expect(r.days[1].events[1]).toMatchObject({ title: '一蘭', category: 'food', cost: 0, location: '' })
        expect(r.days[1].events[1].id).toBeTruthy()
        expect(r.days[0].events.map(e => e.id)).toEqual(['b'])
        expect(r.backups.map(e => e.id)).toEqual(['a'])
    })
})

describe('補備註', () => {
    it('加在原本的後面；已經有的不會再加一次', () => {
        const t = trip()
        t.days[0].events[0].notes = '帶水'
        const c = update({ addNote: '傍晚點燈最漂亮' })
        expect(viewChange(t, c).lines).toEqual([{ label: '備註', from: '帶水', to: '帶水\n傍晚點燈最漂亮' }])
        const r = applyChanges(t, [c])
        expect(viewChange(r, c).lines).toEqual([])
        expect(r.days[0].events[0]).not.toHaveProperty('addNote')
    })
})

describe('訂單、末班車、類型、優惠', () => {
    const booked = (more = {}) => { const t = trip(); t.days[0].events[0].booking = { status: 'todo', deadline: '2027-01-01', note: '靠窗' }; t.days[0].events[0].discounts = [{ name: '九折', url: 'https://a.test/' }, { name: '學生票', url: '' }]; return Object.assign(t, more) }

    it('預訂：和原本的合在一起，確認碼看得到前後', () => {
        const c = update({ booking: { status: 'booked', code: 'NEW77', freeCancelUntil: '2027-01-02' } }), t = booked()
        expect(viewChange(t, c)).toMatchObject({ state: 'ok', lines: [{ label: '預訂', from: '待訂，1/1 前要訂', to: '已訂，確認碼 NEW77，1/2 前可免費取消' }] })
        const r = applyChanges(t, [c])
        expect(r.days[0].events[0].booking).toEqual({ status: 'booked', code: 'NEW77', freeCancelUntil: '2027-01-02', note: '靠窗' })
        expect(viewChange(r, c).state).toBe('same')
    })

    it('優惠：原本的留著，同名的換掉；附來源，奇怪的網址不給點', () => {
        const c = update({ discounts: [{ name: '九折', url: 'https://b.test/x', until: '2027-03-31' }, { name: '早鳥', url: 'javascript:alert(1)' }] }), t = booked()
        expect(viewChange(t, c).lines).toEqual([{ label: '優惠', from: '九折', to: '九折，到 3/31', web: 'https://b.test/x' }, { label: '優惠', from: '', to: '早鳥' }])
        expect(applyChanges(t, [c]).days[0].events[0].discounts!.map(d => d.name)).toEqual(['學生票', '九折', '早鳥'])
    })

    it('類型：和照名稱判斷的一樣就不用存', () => {
        const set = (kind: any) => applyChanges(trip(), [update({ kind })]).days[0].events[0].kind
        expect(viewChange(trip(), update({ kind: 'port' })).lines).toEqual([{ label: '類型', from: '博物館', to: '港口' }])
        expect([set('port'), set('station'), set('none')]).toEqual([undefined, 'station', 'none'])
    })

    it('住宿：日期和時間補上；連日期一起換到別天，不會再移一次', () => {
        const h = { id: 'h', title: '飯店', time: '18:00', location: '', category: 'stay' as const }
        const c: ProposalChange = { type: 'update', day: 1, id: 'h', before: h, to: 0, set: { stayInfo: { startDate: '2027-01-04', endDate: '2027-01-07' } } }
        expect(viewChange(trip(), c).lines[1]).toEqual({ label: '住宿', from: '1/5 15:00 入住，1/6 11:00 退房', to: '1/4 15:00 入住，1/7 11:00 退房' })
        expect(applyChanges(trip(), [c]).days[0].events[2].stayInfo).toEqual({ startDate: '2027-01-04', endDate: '2027-01-07', checkIn: '15:00', checkOut: '11:00' })
    })

    it('航班：照訂單放進去，不拿兩地時間算長度', () => {
        const c: ProposalChange = { type: 'add', day: 1, set: { category: 'flight', title: '搭機返程（TPE）', location: 'FUK 機場', time: '19:20', endTime: '20:50', booking: { status: 'booked', code: 'PNR001' }, transports: [{ type: 'flight', flightNo: 'BR105', dep: '19:20', arr: '20:50' }] } }
        expect(viewChange(trip(), c).lines.find(l => l.label === '預訂')).toEqual({ label: '預訂', from: '', to: '已訂，確認碼 PNR001' })
        const e = applyChanges(trip(), [c]).days[1].events[1]
        expect(e).toMatchObject({ category: 'flight', booking: { code: 'PNR001' }, transports: [{ flightNo: 'BR105' }] })
        expect(e).not.toHaveProperty('duration')
    })

    it('末班車：設定在那一天，不會動到站', () => {
        const c: ProposalChange = { type: 'lastTrain', day: 0, set: { time: '23:41', line: '本線', source: 'https://a.test/t' } }, t = trip()
        expect(viewChange(t, c)).toEqual({ type: 'add', title: '回住宿的末班車', day: 0, state: 'ok', lines: [{ label: '末班車', from: '', to: '23:41 本線', web: 'https://a.test/t' }] })
        const r = applyChanges(t, [c])
        expect(r.days[0].lastTrain).toEqual({ time: '23:41', line: '本線', source: 'https://a.test/t' })
        expect(r.days[0].events).toEqual(t.days[0].events)
        expect(t.days[0]).not.toHaveProperty('lastTrain')
        expect(viewChange(r, c).state).toBe('same')
        expect(viewChange(t, { ...c, day: 9 }).state).toBe('noDay')
    })
})
