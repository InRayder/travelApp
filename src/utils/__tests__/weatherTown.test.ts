import { describe, expect, it } from 'vitest'
import { CITIES, guessCountry, nearestCity } from '../../../shared/places.js'
import { MODELS, ORDER } from '../../city3d/cities.js'
import { CITY_MODELS } from '../../data/cityModels'
import { describeWeather } from '../../services/weather'
import { asWx, weatherTown } from '../weatherTown'

describe('立體小城市', () => {
    it('名單和模型對得上，每座都在城市清單裡', () => {
        expect(Object.keys(CITY_MODELS)).toEqual(ORDER)
        const flat = Object.entries(CITY_MODELS).flatMap(([region, l]) => Object.entries(l).map(([n, note]) => [n, region, note]))
        expect(flat.sort()).toEqual(Object.entries(MODELS).map(([n, m]) => [n, m.region, m.note]).sort())
        for (const [n, region] of flat) expect(CITIES.find(c => c[0] === n)?.[1], n).toBe(region === '台灣' ? 'tw' : 'jp')
    })
    it('有專屬模型的用那一座，其他挑通用型', async () => {
        expect(await weatherTown({ lat: 33.2665, lng: 131.369 })).toMatchObject({ name: '由布院', base: '', country: 'jp' })
        expect(await weatherTown({ lat: 24.8837, lng: 121.287 })).toMatchObject({ name: '大溪', base: '鄉鎮', country: 'tw' })
        expect(await weatherTown({ lat: 7.8804, lng: 98.3923 })).toMatchObject({ name: '普吉', base: '海邊', country: 'th' })
        expect(await weatherTown({ lat: 37.5665, lng: 126.978 })).toMatchObject({ name: '首爾', base: '都市' })
    })
    it('城市名單以外的寫縣市，海拔高的用山裡；查不到就不寫名字', async () => {
        expect(await weatherTown({ lat: 34.71, lng: 137.72 }, 5)).toEqual({ name: '靜岡縣', label: '靜岡縣', base: '鄉鎮', country: 'jp' })
        expect(await weatherTown({ lat: 36.25, lng: 137.63 }, 1500)).toMatchObject({ label: '長野縣', base: '山裡' })
        expect(await weatherTown({ lat: 48.4, lng: 2.7 })).toMatchObject({ label: '', country: '' })
    })
    it('天氣的名稱都畫得出來', () => {
        for (const code of [0, 2, 3, 45, 51, 63, 73, 95]) expect(asWx(describeWeather(code).label)).toBe(describeWeather(code).label)
        expect(asWx('多雲')).toBe('陰')
    })
    it.each([['國營常陸海濱公園', 36.4006, 140.5914, '日立'], ['東尋坊', 36.238, 136.125, '福井'], ['恐龍博物館', 36.083, 136.506, '福井'], ['鳴門漩渦', 34.2389, 134.643, '德島'], ['鵜戶神宮', 31.6503, 131.4665, '宮崎'], ['出雲大社', 35.4019, 132.6856, '出雲'], ['錦帶橋', 34.1676, 132.1783, '岩國'], ['成田山新勝寺', 35.7858, 140.3183, '成田'], ['大內宿', 37.3337, 139.861, '會津若松']])('%s（%s, %s）算在%s', (_n, lat, lng, name) => { expect(nearestCity({ lat, lng })?.name).toBe(name) })
    it('在成田機場降落不算去過成田', () => {
        for (const [lat, lng] of [[35.772, 140.3929], [35.7648, 140.3863], [35.7739, 140.3877]]) expect(nearestCity({ lat, lng })).toBeNull()
    })
    it('看起來像城市的字不會被當成日本', () => {
        for (const title of ['今日立刻出發', '高知名度餐廳', '露出雲海', '松本清採買']) expect(guessCountry({ title, days: [] }), title).toBe('')
    })
})
