import { describe, expect, it } from 'vitest'
import { parseList } from '../listPaste'

const read = (t: string) => parseList(t, '2026-12-25')
const one = (t: string) => read(t).items[0]

describe('讀貼上的清單', () => {
    it('日期分天、項目符號、時間、停留、花費', () => {
        const r = read('3/13\n10:00 門司港 2小時\n- 燒咖哩午餐 1500\n- 唐戶市場 1小時\n3/14（日）\n1. 太宰府天滿宮\n2. 巷口甜點店 30分')
        expect(r.startDate).toBe('2027-03-13')
        expect(r.days).toBe(2)
        expect(r.items).toEqual([
            { name: '門司港', kind: 'fun', day: 0, at: 600, min: 120 },
            { name: '燒咖哩午餐', kind: 'food', day: 0, cost: 1500 },
            { name: '唐戶市場', kind: 'food', day: 0, min: 60 },
            { name: '太宰府天滿宮', kind: 'fun', day: 1 },
            { name: '巷口甜點店', kind: 'food', day: 1, min: 30 },
        ])
    })
    it('Day 1、第二天、完整日期、中間空一天', () => {
        expect(read('Day 1\n淺草寺\nDay 3\n上野公園').items.map(x => x.day)).toEqual([0, 2])
        expect(read('第一天：淺草寺\n第二天\n上野公園').items).toEqual([{ name: '淺草寺', kind: 'fun', day: 0 }, { name: '上野公園', kind: 'fun', day: 1 }])
        const r = read('2027-02-01\n大阪城\n2027-02-03 海遊館')
        expect([r.startDate, r.days, r.items[1].day]).toEqual(['2027-02-01', 3, 2])
        expect(read('Day 1 3/12\n淺草寺').items).toEqual([{ name: '淺草寺', kind: 'fun', day: 0 }])
    })
    it('各種時間寫法', () => {
        expect(one('下午2點 福岡塔')).toMatchObject({ name: '福岡塔', at: 840 })
        expect(one('晚上7點半 牛腸鍋')).toMatchObject({ name: '牛腸鍋', at: 1170, kind: 'food' })
        expect(one('10:00-11:30 大濠公園')).toMatchObject({ name: '大濠公園', at: 600, min: 90 })
        expect(one('福岡塔（1.5小時）')).toMatchObject({ name: '福岡塔', min: 90 })
        expect(one('１０：３０ 櫛田神社 40分鐘')).toMatchObject({ name: '櫛田神社', at: 630, min: 40 })
        expect(one('小倉城 一小時半')).toMatchObject({ min: 90 })
    })
    it('花費', () => {
        expect(one('福岡塔 ¥1,000')).toMatchObject({ name: '福岡塔', cost: 1000 })
        expect(one('福岡塔 800円')).toMatchObject({ name: '福岡塔', cost: 800 })
    })
    it('沒寫日期就不分天，不會把網址、空行、純符號當成一站', () => {
        const r = read('淺草寺\n\n---\nhttps://example.com/a\n✅ 晴空塔')
        expect(r.items.map(x => x.name)).toEqual(['淺草寺', '晴空塔'])
        expect(r.items.every(x => x.day === null)).toBe(true)
        expect(r.startDate).toBeUndefined()
    })
    it('名字裡有數字不會被切掉', () => {
        expect(one('teamLab 9 號展區').name).toBe('teamLab 9 號展區')
        expect(one('21_21 DESIGN SIGHT').name).toBe('21_21 DESIGN SIGHT')
        expect(one('1. 109 百貨').name).toBe('109 百貨')
        expect(one('3 天 2 夜清單')?.day).toBe(null)
    })
    it('類型', () => {
        expect(one('Hotel Hakata check in').kind).toBe('stay')
        expect(one('搭新幹線去小倉').kind).toBe('transport')
        expect(one('天神地下街').kind).toBe('shop')
    })
    it('住宿名字拿掉 check in、入住', () => {
        expect(parseList('Hotel Hakata check in\n博多飯店入住\n退房', '2026-12-25').items.map(x => [x.kind, x.name])).toEqual([['stay', 'Hotel Hakata'], ['stay', '博多飯店'], ['stay', '退房']])
    })
})
