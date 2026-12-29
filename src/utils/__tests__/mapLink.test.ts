import { describe, expect, it } from 'vitest'
import { mapSiteUrl, placeQuery, stopMapUrl } from '../mapLink'

describe('mapSiteUrl', () => {
    it.each([
        'https://maps.app.goo.gl/abc123',
        'https://goo.gl/maps/abc123',
        'https://www.google.com/maps/place/%E6%9D%B1%E4%BA%AC/@35.6,139.7,17z',
        'https://www.google.com.tw/maps?q=1,2',
        'https://google.co.jp/maps/search/?api=1&query=x',
        'https://maps.google.com/?cid=1',
        'https://google.com/?cid=1',
        'https://map.naver.com/p/entry/place/11664082',
        'https://place.map.kakao.com/123',
        'https://map.kakao.com/link/map/123',
        'https://maps.apple.com/place?coordinate=35.6,139.7',
        'https://maps.apple/p/abc',
    ])('留著 %s', url => { expect(mapSiteUrl(url)).toBe(url) })

    it('http 和沒寫 https 的補成 https', () => {
        expect(mapSiteUrl('http://maps.google.com/?cid=1')).toBe('https://maps.google.com/?cid=1')
        expect(mapSiteUrl('maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc')
    })

    it.each([
        undefined, '', 'javascript:alert(1)', 'https://example.com/maps/',
        'https://google.com.example.com/maps/', 'https://www.google.com@example.com/maps/', 'https://user@www.google.com/maps/',
        'https://www.google.com/url?q=https://example.com', 'https://maps.google.com/url?q=https://example.com',
        'https://map.naver.com.example.com/p/', 'https://blog.naver.com/map', 'https://naver.me/abc', 'https://kko.to/abc', 'https://maps.apple.example.com/',
        'https://www.google.com/mapsx', 'https://goo.gl/abc', 'https://sites.google.com/maps/', 'https://www.google.com:8443/maps/',
    ])('不收 %s', url => { expect(mapSiteUrl(url)).toBe('') })
})

it('不是地圖網站的連結，改用地點搜尋', () => {
    const search = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('博多駅')}`
    expect(stopMapUrl({ mapUrl: 'https://example.com/', location: '博多駅', title: '車站' })).toBe(search)
    expect(stopMapUrl({ title: '博多駅' })).toBe(search)
    expect(stopMapUrl({ mapUrl: 'https://maps.app.goo.gl/a', title: '博多駅' })).toBe('https://maps.app.goo.gl/a')
})

describe('placeQuery：用文字找一站', () => {
    const at = { lat: 33.58975, lng: 130.42284 }
    it('地圖上的名稱 → 完整連結裡的店名 → 地點 → 站名，都沒有才用座標', () => {
        const e = { ...at, title: '抵達博多', location: 'Miyako Hotel Hakata', mapUrl: 'https://www.google.com/maps/place/%E9%83%BD+%E3%83%9B%E3%83%86%E3%83%AB/@33.5,130.4,17z', mapName: '都ホテル 博多' }
        expect(placeQuery(e)).toBe('都ホテル 博多')
        expect(placeQuery({ ...e, mapName: ' ' })).toBe('都 ホテル')
        expect(placeQuery({ ...e, mapName: '', mapUrl: 'https://maps.app.goo.gl/a' })).toBe('Miyako Hotel Hakata')
        expect(placeQuery({ ...at, title: '櫛田神社' })).toBe('櫛田神社')
        expect(placeQuery({ ...at, title: '', location: '' })).toBe('33.58975,130.42284')
    })
    it('地點只寫到縣市、區，把站名加在前面', () => {
        expect(placeQuery({ title: '門司港', location: '北九州市' })).toBe('門司港 北九州市')
        expect(placeQuery({ title: '集合', location: '函館駅' })).toBe('函館駅')
    })
    it('放大頭針的連結只有座標，不當成名稱', () => {
        expect(placeQuery({ mapUrl: "https://www.google.com/maps/place/33%C2%B035'23.1%22N+130%C2%B025'22.2%22E/@33.5,130.4,17z", title: '集合點' })).toBe('集合點')
    })
    it.each([
        ['都酒店 放行李', '都酒店'], ['都酒店（寄放行李）', '都酒店'], ['都酒店、辦理入住', '都酒店'], ['熊本車站還車', '熊本車站'], ['Hotel A check-in', 'Hotel A'],
        ['千如寺（糸島市雷山626）', '千如寺（糸島市雷山626）'], ['放行李', '別的'],
    ])('地點「%s」找「%s」', (location, want) => { expect(placeQuery({ location, title: '別的' })).toBe(want) })
})
