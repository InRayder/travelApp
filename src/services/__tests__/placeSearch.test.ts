import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSearchCacheForTest, pointFromText, searchPlaces, searchVariants, setSearchGapForTest } from '../placeSearch'

const reply = (rows: unknown, ok = true) => vi.fn(async (_url: string) => ({ ok, status: ok ? 200 : 500, json: async () => rows }))
const row = (name: string, lat: number, lon: number) => ({ name, display_name: `${name}, 福岡縣`, lat: String(lat), lon: String(lon) })

beforeEach(() => { clearSearchCacheForTest(); setSearchGapForTest(0) })
afterEach(() => { vi.unstubAllGlobals(); setSearchGapForTest(1100) })

describe('搜尋地點', () => {
    it('帶上國家和附近範圍；同一個字這次打開只問一次', async () => {
        const f = reply([row('太宰府站', 33.519, 130.531)])
        vi.stubGlobal('fetch', f)
        const ctx = { country: 'jp', near: { lat: 33.59, lng: 130.42 } }
        expect(await searchPlaces(' 太宰府站 ', ctx)).toEqual([{ name: '太宰府站', address: '太宰府站, 福岡縣', lat: 33.519, lng: 130.531 }])
        await searchPlaces('太宰府站', ctx)
        expect(f).toHaveBeenCalledTimes(1)
        const u = new URL(f.mock.calls[0][0])
        expect(u.searchParams.get('countrycodes')).toBe('jp')
        expect(u.searchParams.get('viewbox')).toBeTruthy()
    })
    it('同一個地方的重複結果合成一筆，附近的排前面，壞資料跳過', async () => {
        vi.stubGlobal('fetch', reply([row('一蘭', 35.69, 139.7), row('一蘭', 33.593, 130.404), row('一蘭', 33.5931, 130.4041), { name: '壞的', lat: 'x' }]))
        const out = await searchPlaces('一蘭', { near: { lat: 33.59, lng: 130.42 } })
        expect(out.map(x => x.lat)).toEqual([33.593, 35.69])
    })
    it('空白不搜；失敗會丟錯誤，而且不記起來', async () => {
        const bad = reply([], false)
        vi.stubGlobal('fetch', bad)
        expect(await searchPlaces('  ')).toEqual([])
        expect(bad).not.toHaveBeenCalled()
        await expect(searchPlaces('天神')).rejects.toThrow()
        vi.stubGlobal('fetch', reply([row('天神站', 33.59, 130.39)]))
        expect(await searchPlaces('天神')).toHaveLength(1)
    })
    it('連按兩次會隔開，不超過服務規定的次數', async () => {
        setSearchGapForTest(60)
        const at: number[] = []
        vi.stubGlobal('fetch', vi.fn(async () => { at.push(Date.now()); return { ok: true, json: async () => [] } }))
        await Promise.all([searchPlaces('a1'), searchPlaces('b2')])
        expect(at[1] - at[0]).toBeGreaterThanOrEqual(50)
    })
    it('座標和 Google 地圖網址不用搜尋', () => {
        expect(pointFromText('33.59, 130.42')).toEqual({ lat: 33.59, lng: 130.42 })
        expect(pointFromText('https://www.google.com/maps/place/x/@34.9948,135.785,17z')).toMatchObject({ lat: 34.9948, lng: 135.785 })
        expect(pointFromText('99.1, 200.5')).toBeNull()
        expect(pointFromText('一蘭 天神')).toBeNull()
    })
    it('附近找不到時換日文漢字、只留店名再找；換寫法只找附近', async () => {
        const f = vi.fn(async (url: string) => ({ ok: true, json: async () => (new URL(url).searchParams.get('q') === '一蘭' ? [row('一蘭', 33.593, 130.404)] : []) }))
        vi.stubGlobal('fetch', f)
        expect(searchVariants('太宰府天滿宮', 'jp')).toEqual(['太宰府天滿宮', '太宰府天満宮'])
        expect(searchVariants('太宰府天滿宮', 'kr')).toEqual(['太宰府天滿宮'])
        expect(await searchPlaces('一蘭 本社総本店', { country: 'jp', near: { lat: 33.59, lng: 130.42 } })).toHaveLength(1)
        expect(f).toHaveBeenCalledTimes(2)
        expect(new URL(f.mock.calls[0][0]).searchParams.has('bounded')).toBe(false)
        expect(new URL(f.mock.calls[1][0]).searchParams.get('bounded')).toBe('1')
    })
})
