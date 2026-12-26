import { describe, expect, it } from 'vitest'
import { alertsIn, areasAt, isStale, nearAreas, officeOf } from '../../shared/jma.js'

const sq = (w: number, s: number, e: number, n: number) => [[w, s], [e, s], [e, n], [w, n], [w, s]]
const poly = (...rings: number[][][]) => ({ features: [{ geometry: { type: 'Polygon', coordinates: rings } }] })
const report = (at: string, kinds: object[], code = 'A') => ({ reportDatetime: at, warning: { class20Items: [{ areaCode: code, kinds }] } })

describe('座標找市町村', () => {
    const shapes = { A: poly(sq(130, 33, 131, 34), sq(130.4, 33.4, 130.6, 33.6)), B: poly(sq(130.4, 33.4, 130.6, 33.6)) }
    it('有洞的地方算在洞裡那個市', () => {
        expect(areasAt(shapes, 33.2, 130.2)).toEqual(['A'])
        expect(areasAt(shapes, 33.5, 130.5)).toEqual(['B'])
    })
    it('海邊 1 公里內算最近的，更遠就沒有', () => {
        expect(areasAt(shapes, 32.995, 130.2)).toEqual(['A'])
        expect(areasAt(shapes, 32.9, 130.2)).toEqual([])
    })
    it('先用四個角篩', () => {
        const box = { name: 'A', sw: [33, 130] as [number, number], ne: [34, 131] as [number, number] }
        expect(nearAreas({ A: box }, 33.5, 130.5)).toEqual(['A'])
        expect(nearAreas({ A: box }, 35, 130.5)).toEqual([])
    })
    it('對不到氣象台回傳空的', () => expect(officeOf({}, 'A')).toBe(''))
})

describe('讀警報檔', () => {
    it('解除的不算，嚴重的在前，同一種取最新的', () => {
        const a = alertsIn([
            report('2027-01-04T05:00:00+09:00', [{ code: '12', status: '継続' }, { code: '06', status: '発表' }, { code: '15', status: '解除' }]),
            report('2027-01-04T08:00:00+09:00', [{ code: '06', status: '継続' }, { code: '43', status: '発表' }]),
        ], 'A')!
        expect(a.map(x => [x.name, x.at.slice(11, 13)])).toEqual([['大雨危險警報', '08'], ['大雪警報', '08'], ['大雪注意報', '05']])
    })
    it('不認得的代碼要留著', () => expect(alertsIn([report('', [{ code: '99', status: '発表' }])], 'A')).toMatchObject([{ level: 0, name: '' }]))
    it('沒提到這個地方、格式壞掉：是查不到，不是沒有', () => {
        expect(alertsIn([report('', [], 'B')], 'A')).toBeNull()
        expect(alertsIn({ error: 1 }, 'A')).toBeNull()
        expect(alertsIn([report('', [{ status: '発表警報・注意報はなし' }])], 'A')).toEqual([])
    })
    it('陸地比較輕、只有海上到這個等級', () => {
        const kind = { code: '05', status: '発表', properties: [{ significancyPart: { locals: [{ areaName: '陸上', code: '20' }, { areaName: '海上', code: '30' }] } }] }
        expect(alertsIn([report('', [kind])], 'A')![0].seaOnly).toBe(true)
    })
    it('一天沒更新，或讀不到時間，就不能相信', () => {
        const now = Date.parse('2027-01-05T00:00:00Z')
        expect(isStale({ latestControlDatetime: '2027-01-04T12:00:00Z' }, now)).toBe(false)
        expect(isStale({ latestControlDatetime: '2027-01-03T12:00:00Z' }, now)).toBe(true)
        expect(isStale(null, now)).toBe(true)
    })
})
