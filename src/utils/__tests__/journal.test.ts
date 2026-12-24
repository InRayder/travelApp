import { describe, expect, it } from 'vitest'
import type { Day } from '../../stores/types'
import type { DiaryEntry } from '../../services/diary'
import { autoLayout, dayCity, inkFrom, itemLabel, materialsOf, newBook, PAGE_H, PAGE_W, refreshDays, scalePath, sizeOf, strokePath, tripPoints, usedFiles, wrapNote, type JournalItem } from '../journal'

const day = (events: unknown[]) => ({ events }) as unknown as Day
const days = [
    day([
        { title: '福岡空港（抵達）', time: '11:00', category: 'flight', lat: 33.59, lng: 130.45, transports: [{ type: 'flight', flightNo: 'BR106', depAirport: 'TPE', arrAirport: 'FUK', dep: '08:10', arr: '11:15' }] },
        { title: '太宰府天滿宮（參拜）', time: '14:00', category: 'fun', lat: 33.5215, lng: 130.5349, transports: [{ type: 'walk', dep: '13:50' }, { type: 'public', line: '西鐵', dep: '13:00', arr: '13:40' }] },
        { title: '屋台', time: '19:00', category: 'food', lat: 33.5898, lng: 130.4017 },
    ]),
    day([{ title: '小倉城', time: '10:00', category: 'fun', lat: 33.8845, lng: 130.8742 }]),
]
const trip = { title: '九州', startDate: '2027-01-04', days }
const diary = (o: Partial<DiaryEntry>) => ({ date: '2027-01-04', uid: 'me', name: '我', text: '', mood: '', ratings: {}, photos: [], updatedAt: '', ...o }) as DiaryEntry
const at = (iso: string) => new Date(iso)
const get = (now: string, o = {}) => materialsOf({ days, startDate: trip.startDate, index: 0, diaries: [], myId: 'me', now: at(now), ...o })

describe('開一本手札', () => {
    it('封面加上每天一頁，頁名有日期和城市', () => {
        const b = newBook('t1', trip)
        expect(b.pages.map(p => p.name)).toEqual(['封面', '1/4 太宰府', '1/5 北九州'])
        expect(b.pages.map(p => p.date)).toEqual([undefined, '2027-01-04', '2027-01-05'])
        expect(b.pages[0].items.some(i => i.t === 'text' && i.text === '九州')).toBe(true)
    })
    it('封面放整趟路線，沒有座標就放貼紙；阿琵還沒開放，都不會出現', () => {
        const kinds = (t: typeof trip) => newBook('t', t).pages[0].items.map(i => i.t)
        expect(kinds(trip)).toContain('map')
        expect(kinds({ ...trip, days: [day([])] })).toContain('icon')
        const auto = autoLayout({ title: 'a', materials: get('2027-01-05T12:00'), photos: [], stamps: [] })
        expect([...kinds(trip), ...auto.map(i => i.t)]).not.toContain('ap')
    })
    it('還沒填日期也能開', () => {
        const b = newBook('t1', { ...trip, startDate: '' })
        expect(b.pages[1].name).toMatch(/^第 1 天/)
        expect(b.pages[1].date).toBeUndefined()
        expect(newBook('t', { title: '', startDate: '', days: [] }).pages).toHaveLength(2)
    })
    it('行程改日期：空的手札跟著換，貼過東西就不動', () => {
        const b = newBook('t1', trip), moved = { ...trip, startDate: '2027-02-01' }
        expect(refreshDays(b, trip)).toBe(b)
        const r = refreshDays(b, moved)
        expect(r.pages.map(p => p.date)).toEqual([undefined, '2027-02-01', '2027-02-02'])
        expect(r.pages[0]).toBe(b.pages[0])
        b.pages[1].items.push(inkFrom([[1, 1], [5, 5]], '#000', 4, false))
        expect(refreshDays(b, moved)).toBe(b)
    })
})

describe('旅途中多出來的素材', () => {
    it('時間到了才出現', () => {
        expect(get('2027-01-03T20:00').places).toHaveLength(0)
        const noon = get('2027-01-04T14:30')
        expect(noon.places.map(p => p.label)).toEqual(['太宰府天滿宮'])
        expect(noon.tickets.map(t => t.label)).toEqual(['BR106', '西鐵'])
        expect(noon.routes[0].draft).toMatchObject({ t: 'map', pts: [{ name: '太宰府天滿宮' }] })
        expect(get('2027-01-05T00:30').places).toHaveLength(2)
    })
    it('可以選擇連還沒到的一起列', () => expect(get('2026-12-01T10:00', { all: true }).places).toHaveLength(2))
    it('日記：自己的排前面，旅伴的文字不拿', () => {
        const m = get('2027-01-04T22:00', { diaries: [diary({ uid: 'x', name: '小明', text: '好冷', photos: [{ url: 'b' }] }), diary({ text: '好吃', photos: [{ url: 'a' }] })] })
        expect(m.photos.map(p => [p.url, p.mine])).toEqual([['a', true], ['b', false]])
        expect(m.notes.map(n => n.label)).toEqual(['好吃'])
    })
    it('沒有這一天就什麼都沒有', () => expect(get('2027-01-04T22:00', { index: 9 }).places).toEqual([]))
})

describe('路線', () => {
    it('整趟路線用城市，不算航班', () => expect(tripPoints(days).map(p => p.name)).toEqual(['太宰府', '福岡', '北九州']))
    it('都在同一個城市就用每一站', () => expect(tripPoints([days[1]]).map(p => p.name)).toEqual(['小倉城']))
    it('這天最常待的城市', () => expect(dayCity(days[1])).toBe('北九州'))
})

describe('排版和筆跡', () => {
    it('長日記分行，標點不放行首', () => {
        const t = wrapNote('一二三四五六七八九十一二三，後面還有字', 13)
        expect(t).toBe('一二三四五六七八九十一二三，\n後面還有字')
        expect(wrapNote('自己\n換行')).toBe('自己\n換行')
    })
    it('自動排版：東西都在紙上，照片最多三張', () => {
        const m = get('2027-01-05T12:00', { diaries: [diary({ text: '門司港的燒咖哩很香，好好吃。' })] })
        for (const n of [0, 1, 2, 3]) {
            const items = autoLayout({ title: '1/4 福岡', materials: m, photos: Array.from({ length: n }, (_, i) => ({ file: `f${i}`, tall: false })), stamps: [] })
            expect(items.filter(i => i.t === 'photo')).toHaveLength(n)
            for (const i of items) {
                expect(i.x).toBeGreaterThan(0); expect(i.x).toBeLessThan(PAGE_W)
                expect(i.y).toBeGreaterThan(0); expect(i.y).toBeLessThan(PAGE_H)
            }
        }
    })
    it('筆跡的座標以中心為準，拉長時照比例放大', () => {
        const i = inkFrom([[10, 10], [50, 30], [90, 50]], '#000', 10, true)
        expect(i).toMatchObject({ t: 'ink', x: 50, y: 30, bw: 100, bh: 60, hl: true })
        expect(sizeOf(i)).toEqual([100, 60])
        expect(strokePath([])).toBe('')
        expect(scalePath('M1 2L3 -4', 2, .5)).toBe('M2 1L6 -2')
    })
    it('用到的檔案和圖層名稱', () => {
        const items = [{ t: 'photo', file: 'a', cap: '' }, { t: 'stamp', file: 'b', name: '小倉城' }, { t: 'text', text: '第一行\n第二行' }] as unknown as JournalItem[]
        expect([...usedFiles([{ id: 'p', name: '', paper: 'dot', items }])]).toEqual(['a', 'b'])
        expect(items.map(i => itemLabel(i, () => ''))).toEqual(['照片', '印章 小倉城', '第一行'])
    })
})
