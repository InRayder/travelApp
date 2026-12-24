import { describe, expect, it } from 'vitest'
import { coastKeys, mapShapes, mapView, shapesToSvg, ticketShapes } from '../journalDraw'

const pts = [{ name: '福岡 <A>', lat: 33.59, lng: 130.4 }, { name: '北九州', lat: 33.88, lng: 130.87 }]

describe('路線地圖', () => {
    it('每個點都在圖裡面', () => {
        const v = mapView(pts, 400, 300)
        for (const p of pts) {
            expect(v.px(p.lng)).toBeGreaterThan(20); expect(v.px(p.lng)).toBeLessThan(380)
            expect(v.py(p.lat)).toBeGreaterThan(20); expect(v.py(p.lat)).toBeLessThan(280)
        }
    })
    it('只有一個點也畫得出來', () => {
        const v = mapView([pts[0]], 400, 300)
        expect(Number.isFinite(v.px(130.4))).toBe(true)
        expect(coastKeys(v.box).length).toBeLessThan(10)
    })
    it('跨過換日線，東西方向是對的，也只拿附近的海岸線', () => {
        const v = mapView([{ name: '斐濟', lat: -17.7, lng: 178 }, { name: '薩摩亞', lat: -13.8, lng: -171.8 }], 400, 300)
        expect(v.px(178)).toBeLessThan(v.px(-171.8))
        expect(coastKeys(v.box)).toEqual(expect.arrayContaining(['170_-20', '-180_-20']))
        expect(coastKeys(v.box).length).toBeLessThan(12)
    })
    it('海岸線載好了但附近全是海，底色是海；還沒載到就不畫海', () => {
        const fill = (tiles: null | []) => (mapShapes(pts, 'paper', 400, 300, tiles)[0] as { fill: string }).fill
        expect(fill([])).not.toBe(fill(null))
    })
    it('站名會跳脫，不會變成標籤', () => {
        const svg = shapesToSvg(mapShapes(pts, 'paper', 400, 300, null), 400, 300, '地圖')
        expect(svg).toContain('福岡 &#60;A&#62;')
        expect(svg).not.toContain('<A>')
        expect(svg).not.toMatch(/NaN|undefined/)
    })
})

it('車票：有起訖就寫起訖，什麼都沒填也不會壞', () => {
    const base = { kind: 'flight' as const, title: 'BR106', from: 'TPE', to: 'FUK', dep: '08:10', arr: '11:15', date: '2027-01-04', note: '長榮航空' }
    const svg = shapesToSvg(ticketShapes(base), 420, 190, '')
    for (const t of ['BR106', 'TPE', 'FUK', '08:10', '2027.01.04']) expect(svg).toContain(t)
    expect(shapesToSvg(ticketShapes({ ...base, title: '', from: '', to: '', dep: '', arr: '', date: '', note: '' }), 420, 190, '')).not.toMatch(/undefined|NaN/)
})
