import { describe, expect, it } from 'vitest'
import { googleMapsUrl, stopMapUrl } from '../mapLink'

describe('googleMapsUrl', () => {
    it.each([
        'https://maps.app.goo.gl/abc123',
        'https://goo.gl/maps/abc123',
        'https://www.google.com/maps/place/%E6%9D%B1%E4%BA%AC/@35.6,139.7,17z',
        'https://www.google.com.tw/maps?q=1,2',
        'https://google.co.jp/maps/search/?api=1&query=x',
        'https://maps.google.com/?cid=1',
        'https://google.com/?cid=1',
    ])('留著 %s', url => { expect(googleMapsUrl(url)).toBe(url) })

    it('http 和沒寫 https 的補成 https', () => {
        expect(googleMapsUrl('http://maps.google.com/?cid=1')).toBe('https://maps.google.com/?cid=1')
        expect(googleMapsUrl('maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc')
    })

    it.each([
        undefined, '', 'javascript:alert(1)', 'https://example.com/maps/',
        'https://google.com.example.com/maps/', 'https://www.google.com@example.com/maps/', 'https://user@www.google.com/maps/',
        'https://www.google.com/url?q=https://example.com', 'https://maps.google.com/url?q=https://example.com',
        'https://www.google.com/mapsx', 'https://goo.gl/abc', 'https://sites.google.com/maps/', 'https://www.google.com:8443/maps/',
    ])('不收 %s', url => { expect(googleMapsUrl(url)).toBe('') })
})

it('不是 Google 地圖的連結，改用地點搜尋', () => {
    const search = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('博多駅')}`
    expect(stopMapUrl({ mapUrl: 'https://example.com/', location: '博多駅', title: '車站' })).toBe(search)
    expect(stopMapUrl({ title: '博多駅' })).toBe(search)
    expect(stopMapUrl({ mapUrl: 'https://maps.app.goo.gl/a', title: '博多駅' })).toBe('https://maps.app.goo.gl/a')
})
