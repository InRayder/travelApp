import { describe, it, expect } from 'vitest'
import { dayMoves, landOf, mainPlace, railStops, seasonOf, splitTitle, spendRemark, stickersOf, topSpend, tripMood } from '../recapScene'

const move = (type: string, duration = 0, line = '') => ({ type, duration, line }) as any
const day = (titles: string[], o: any = {}) => ({
    index: 0, date: '', dateStr: '', highlight: null,
    stops: titles.map((title, i) => ({ id: `${i}`, title, category: 'fun' })), ...o,
}) as any

describe('回顧圖卡：看行程挑素材', () => {
    it('主要交通看搭多久；巴士從路線名稱認，渡輪和飛機另外記', () => {
        const of = (...t: any[]) => dayMoves([{ category: 'fun', transports: t }])
        expect(of(move('public', 40), move('drive', 20)).vehicle).toBe('train')
        expect(of(move('public', 40, '公車 201')).vehicle).toBe('bus')
        expect(of(move('taxi', 30), move('ferry', 90))).toEqual({ vehicle: 'car', ferry: true, flight: false })
        // 走路時間要比搭車多一倍以上才算走路的一天
        expect(of(move('walk', 30), move('public', 20)).vehicle).toBe('train')
        expect(of(move('walk', 60), move('public', 20)).vehicle).toBe('walk')
        expect(of()).toEqual({ vehicle: null, ferry: false, flight: false })
        expect(dayMoves([{ category: 'flight', transports: [] }]).flight).toBe(true)
    })

    it('風景看地名；北海道、中山這種名字不會被當成海或山', () => {
        expect(landOf(day(['七星潭海邊', '夜市']))).toBe('sea')
        expect(landOf(day(['知本溫泉']))).toBe('onsen')
        expect(landOf(day(['北海道大學', '中山站'].slice(0, 1)))).toBe('town')
        expect(landOf(day(['老街'], { moves: { ferry: true } }))).toBe('sea')
    })

    it('貼紙對得上地名就用，對不上給通用的', () => {
        expect(stickersOf(day(['一蘭拉麵 總本店', '太宰府天滿宮'])).slice(0, 2)).toEqual(['ramen', 'torii'])
        expect(stickersOf(day(['朋友家']))).toEqual(['camera'])
    })

    it('季節：南半球反過來；下雪只在冬天而且夠北', () => {
        expect(seasonOf('2027-01-04')).toBe('winter')
        expect(seasonOf('2027-01-04', -34)).toBe('summer')
        const mood = (startDate: string, lat: number) => tripMood({ startDate, days: [day(['a'], { stops: [{ lat }] })] } as any)
        expect(mood('2027-01-04', 33.6)).toMatchObject({ snow: true, plane: false })
        expect(mood('2027-01-04', 25)).toMatchObject({ snow: false })
        expect(mood('2027-07-04', 43)).toMatchObject({ snow: false })
    })

    it('鐵路：天色從早到晚；沒填交通沿用前一天；封面不會整群人在路上走', () => {
        const recap = { days: [day(['a'], { moves: { vehicle: 'walk' } }), day(['b'], { moves: { vehicle: 'car' } }), day(['c'], { moves: { vehicle: null } })] } as any
        const cards = [{ kind: 'cover' }, { kind: 'stats' }, { kind: 'day', day: 0 }, { kind: 'day', day: 1 }, { kind: 'day', day: 2 }, { kind: 'spend' }] as any
        const s = railStops(cards, recap)
        expect(s.map(x => x.vehicle)).toEqual(['car', 'car', 'walk', 'car', 'car', 'car'])
        expect(s.map(x => x.sky)).toEqual([0, 1, 2, 3, 4, 5])
    })

    it('主要地點：有人按讚的優先', () => {
        expect(mainPlace(day(['甲', '乙']), new Set(['1']))).toBe('乙')
        expect(mainPlace(day([]), new Set())).toBe('自由活動')
    })

    it('標題太長拆兩行，英文單字不拆', () => {
        expect(splitTitle('京都賞楓')).toEqual(['京都賞楓'])
        expect(splitTitle('三個人、五天、吃遍九州的冬天')).toEqual(['三個人、五天、', '吃遍九州的冬天'])
        expect(splitTitle('2027 LaLaport 親子旅行').join(' ')).toContain('LaLaport')
    })

    it('花費最多四類，便條的話照真的數字', () => {
        const byCategory = [50, 20, 15, 10, 5].map((pct, i) => ({ name: `c${i}`, amount: pct * 10, pct }))
        const recap = { spend: { byCategory, perDay: 200, total: 1000, budgetTotal: 0 } } as any
        expect(topSpend(recap).map(c => [c.name, c.pct])).toEqual([['c0', 50], ['c1', 20], ['c2', 15], ['其他', 15]])
        expect(spendRemark(recap, n => `$${n}`)).toEqual(['c0就佔', '一半！'])
        recap.spend.byCategory = [{ name: 'a', amount: 1, pct: 30 }]
        expect(spendRemark(recap, n => `$${n}`)).toEqual(['平均每天', '$200'])
    })
})
