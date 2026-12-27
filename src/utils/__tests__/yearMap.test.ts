import { describe, expect, it } from 'vitest'
import { COUNTRY_NAMES } from '../../data/cities'
import raw from '../../data/worldMap.json'
import type { PassportEntry } from '../passport'
import { decodeWorld, frameOf, visitedOf, type MapFrame } from '../yearMap'

const world = decodeWorld(raw as Record<string, number[][]>)
const trip = (country: string, ...path: [number, number][]) => ({ id: country, entry: { country, path: path.map(([lat, lng]) => ({ lat, lng })) } as PassportEntry })
const see = (f: MapFrame, lat: number, lng: number) => {
    const x = lng + Math.round((f.lng - lng) / 360) * 360
    return Math.abs(x - f.lng) < f.w / 2 && Math.abs(lat - f.lat) < f.h / 2
}
const frame = (...t: ReturnType<typeof trip>[]) => { const v = visitedOf(t, world); return frameOf(world, v.ids, v.spots, 1.15)! }

describe('年度回顧的世界地圖', () => {
    it('城市名單裡的每個國家都畫得出來', () => {
        expect(Object.keys(COUNTRY_NAMES).filter(c => !world[c]?.length)).toEqual([])
    })
    it('去過的國家照護照寫的；路過的機場不算，沒寫國家才用位置找', () => {
        expect(visitedOf([trip('jp', [33.59, 130.4], [25.08, 121.23])], world)).toEqual({ ids: ['jp'], spots: [{ lat: 33.59, lng: 130.4 }] })
        expect(visitedOf([trip('custom', [48.86, 2.35])], world).ids).toEqual(['fr'])
        expect(visitedOf([trip('custom')], world).ids).toEqual([])
    })
    it('台灣、韓國、日本都框得進去，看得到鄰居，又不會拉太遠', () => {
        const f = frame(trip('tw', [22.99, 120.2]), trip('kr', [37.58, 126.98]), trip('jp', [35, 135.76]))
        for (const p of [[22, 120.8], [37.58, 126.98], [45.4, 141.7], [30, 120]]) expect(see(f, p[0], p[1])).toBe(true)
        expect(see(f, 48.86, 2.35)).toBe(false)
        expect(f.h).toBeLessThan(35)
    })
    it('日本和夏威夷走太平洋那邊，不繞地球一圈', () => {
        const f = frame(trip('jp', [35, 135.76]), trip('us', [21.3, -157.8]))
        expect(see(f, 35, 135.76) && see(f, 21.3, -157.8)).toBe(true)
        expect(see(f, 48.86, 2.35)).toBe(false)
    })
    it('沒有位置就框那個國家；都不知道是 null', () => {
        expect(see(frame(trip('ch')), 46.8, 8.2)).toBe(true)
        expect(frame(trip('custom'))).toBeNull()
    })
})
