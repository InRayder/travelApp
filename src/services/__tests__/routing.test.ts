import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearRouteCache, getRoute, googleTransitUrl, legRouteMode, setRouteGapForTest } from '../routing'
import type { Event } from '../../stores/types'

const A = { lat: 33.5902, lng: 130.4207 }
const B = { lat: 33.5931, lng: 130.4045 }
const reply = { routes: [{ duration: 1230, distance: 1684, geometry: { coordinates: [[130.4207, 33.5902], [130.4045, 33.5931]] } }] }
const mockFetch = (fn: () => Promise<any>) => {
    const f = vi.fn(fn)
    vi.stubGlobal('fetch', f)
    return f
}

beforeEach(() => {
    localStorage.clear()
    setRouteGapForTest(0)
})

describe('實際路線', () => {
    it('換算分鐘、公里、座標順序，第二次用存的結果', async () => {
        const f = mockFetch(async () => ({ ok: true, json: async () => reply }))
        const r = await getRoute('walk', A, B)
        expect(r).toEqual({ minutes: 21, km: 1.68, path: [[33.5902, 130.4207], [33.5931, 130.4045]] })
        expect((f.mock.calls[0] as any[])[0]).toContain('/routed-foot/route/v1/driving/130.42070,33.59020;130.40450,33.59310')
        expect(await getRoute('walk', A, B)).toEqual(r)
        expect(f).toHaveBeenCalledTimes(1)
    })

    it('登出清掉後會重新查', async () => {
        const f = mockFetch(async () => ({ ok: true, json: async () => reply }))
        await getRoute('walk', A, B)
        clearRouteCache()
        expect(localStorage.length).toBe(0)
        await getRoute('walk', A, B)
        expect(f).toHaveBeenCalledTimes(2)
    })

    it('同時查同一段只送一次；失敗回 null 而且不會存，下次再查', async () => {
        const f = mockFetch(async () => ({ ok: false, status: 429 }))
        expect(await Promise.all([getRoute('drive', A, B), getRoute('drive', A, B)])).toEqual([null, null])
        expect(f).toHaveBeenCalledTimes(1)
        await getRoute('drive', A, B)
        expect(f).toHaveBeenCalledTimes(2)
    })

    it('走路太遠不查', async () => {
        const f = mockFetch(async () => ({ ok: true, json: async () => reply }))
        expect(await getRoute('walk', A, { lat: 34.69, lng: 135.5 })).toBeNull()
        expect(f).not.toHaveBeenCalled()
    })

    it('只有單段步行、開車、計程車才畫實際道路', () => {
        const e = (...types: string[]) => ({ transports: types.map(type => ({ type })) }) as Event
        expect(legRouteMode(e('walk'))).toBe('walk')
        expect(legRouteMode(e('taxi'))).toBe('drive')
        expect(legRouteMode(e('public'))).toBeNull()
        expect(legRouteMode(e('public', 'walk'))).toBeNull()
    })

    it('Google 地圖連結帶起點、終點與大眾運輸；沒座標用地點名稱', () => {
        expect(googleTransitUrl(A, { location: '太宰府 天滿宮' })).toBe(
            `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('33.5902,130.4207')}&destination=${encodeURIComponent('太宰府 天滿宮')}&travelmode=transit`)
    })
})
