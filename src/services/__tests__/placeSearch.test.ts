import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSearchCacheForTest, findEntry, findLocal, localAddr, pointFromText, searchPlaces, searchVariants, setSearchGapForTest } from '../placeSearch'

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

describe('當地寫法的地址', () => {
    const ichiran = { name: '一蘭', display_name: '一蘭, 2, 中洲五丁目, 中洲, 博多区, 福岡市, 福岡県, 810-0801, 日本', address: { house_number: '2', administrative: '中洲五丁目', quarter: '中洲', suburb: '博多区', city: '福岡市', province: '福岡県', country: '日本', country_code: 'jp' } }
    it('日本從大寫到小，韓國寫到路名門牌，其他照原本的', () => {
        expect(localAddr(ichiran, 'ja')).toBe('福岡県福岡市博多区中洲五丁目2')
        expect(localAddr({ address: { country_code: 'kr', house_number: '48', road: '명동길', borough: '중구', city: '서울특별시' } }, 'ko')).toBe('서울특별시 중구 명동길 48')
        expect(localAddr({ name: 'Le Café', display_name: 'Le Café, 5, Rue X, Paris, 75001, France', address: { country: 'France' } }, 'fr')).toBe('5, Rue X, Paris, 75001')
        expect(localAddr({ error: 'Unable to geocode' }, 'ja')).toBe('')
    })
    it('用當地語言、只在附近找；找到店名才算確定', async () => {
        const f = reply([ichiran])
        vi.stubGlobal('fetch', f)
        expect(await findLocal('一蘭', 'ja', { country: 'jp', near: { lat: 33.593, lng: 130.404 } })).toEqual({ name: '一蘭', addr: '福岡県福岡市博多区中洲五丁目2', sure: true })
        const u = new URL(f.mock.calls[0][0])
        expect([u.searchParams.get('accept-language'), u.searchParams.get('bounded')]).toEqual(['ja', '1'])
    })
    it('店名找不到就照座標查，標成不確定；沒有座標就說找不到', async () => {
        vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => (url.includes('/reverse') ? { ...ichiran, name: '別家' } : []) })))
        expect(await findLocal('海景咖啡廳', 'ja', { country: 'jp', near: { lat: 33.6, lng: 130.2 } })).toEqual({ name: '', addr: '福岡県福岡市博多区中洲五丁目2', sure: false })
        expect(await findLocal('海景咖啡廳', 'ja', { country: 'jp' })).toBeNull()
    })
})

describe('住宿的英文資料（Visit Japan Web）', () => {
    const hotel = { name: 'Hotel Gracery Shinjuku', address: { house_number: '1', administrative: 'Kabukichō 1', quarter: 'Kabukichō', city: 'Shinjuku', postcode: '160-0021', country_code: 'jp' }, extratags: { 'contact:phone': '+81-3-6833-2489' } }
    it('用店名找到：轉成官方收的格式，門牌留給使用者補', async () => {
        vi.stubGlobal('fetch', reply([hotel]))
        expect(await findEntry('Hotel Gracery Shinjuku', {})).toEqual({ sure: true, entry: { zip: '1600021', addr: 'KABUKICHO 1-', name: 'HOTEL GRACERY SHINJUKU', tel: '0368332489' } })
    })
    it('店名找不到、只查到附近：只給町名', async () => {
        const area = { name: '', address: { neighbourhood: 'Higashihie 1-chome', quarter: 'Hiemachi', postcode: '812-0014', country_code: 'jp' }, extratags: { phone: '+81 92 000 0000' } }
        vi.stubGlobal('fetch', vi.fn(async (u: string) => ({ ok: true, json: async () => u.includes('/reverse') ? area : [] })))
        expect(await findEntry('博多某飯店', { near: { lat: 33.59, lng: 130.42 } })).toEqual({ sure: false, entry: { zip: '', addr: 'HIGASHIHIE 1-', name: '', tel: '' } })
        expect(await findEntry('博多某飯店', {})).toBeNull()
    })
})
