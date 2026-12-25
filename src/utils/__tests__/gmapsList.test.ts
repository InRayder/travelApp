// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { deflateRawSync } from 'node:zlib'
import { parseListCsv, parseStarredJson, readGmapsFiles } from '../gmapsList'
import { isRoughPoint, pointFromFeatureId } from '../gmapsPoint'
import { distanceKm } from '../../services/tripCheck'
import { directionsUrl } from '../today'

const TOWER = 'https://www.google.com/maps/place/%E6%9D%B1%E4%BA%AC%E9%90%B5%E5%A1%94/data=!4m2!3m1!1s0x60188bbd9009ec09:0x481a93f0d2a409dd'
const CSV = `福岡行程要去的\n\n標題,附註,網址,標記,留言\n東京鐵塔,"夜景, ""一定要""\n晚上去",${TOWER},,\n有個網頁,,https://example.com/maps,,\n放大頭針的點,,"https://www.google.com/maps/search/33.5897,130.4111",,\n`

/** 最小的 zip：一個檔案一筆，壓不壓縮都可以 */
function zip(files: Record<string, string>, packed = true): File {
    const parts: Buffer[] = [], dir: Buffer[] = []
    let at = 0
    for (const [name, text] of Object.entries(files)) {
        const n = Buffer.from(name), raw = Buffer.from(text), body = packed ? deflateRawSync(raw) : raw
        const head = Buffer.alloc(30), row = Buffer.alloc(46)
        head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(n.length, 26)
        row.writeUInt32LE(0x02014b50, 0); row.writeUInt16LE(packed ? 8 : 0, 10); row.writeUInt32LE(body.length, 20); row.writeUInt32LE(raw.length, 24)
        row.writeUInt16LE(n.length, 28); row.writeUInt32LE(at, 42)
        parts.push(head, n, body); dir.push(row, n)
        at += 30 + n.length + body.length
    }
    const d = Buffer.concat(dir), end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16)
    return new File([new Uint8Array(Buffer.concat([...parts, d, end]))], 'takeout.zip', { type: 'application/zip' })
}

describe('Google 地圖清單', () => {
    it('網址裡的代號換算回位置', () => {
        // [代號, 實際位置, 容許誤差公里]；老地標的代號有時會偏
        for (const [id, lat, lng, km] of [
            ['0x60188bbd9009ec09:0x481a93f0d2a409dd', 35.6586, 139.7454, .1],
            ['0x3442abb6da9c9e1f:0x1206bcf082fd10a6', 25.0339, 121.5645, .1],
            ['0x6b12ae665e892fdd:0x3133f8d75a1ac251', -33.8568, 151.2153, .2],
            ['0x132f61b6532013ad:0x28f1c82e908503c4', 41.8902, 12.4922, .2],
            ['0x89c25090129c363d:0x40c6a5770d25022b', 40.6892, -74.0445, 1],
        ] as const) expect(distanceKm(pointFromFeatureId(id)!, { lat, lng })!).toBeLessThan(km)
        expect(pointFromFeatureId('https://maps.google.com/?cid=123')).toBeNull()
        expect(pointFromFeatureId('0x0:0x1')).toBeNull()
    })
    it('讀 csv：看內容不看欄名，網頁不算地點，附註可以換行', () => {
        const [a, b, ...rest] = parseListCsv(`\uFEFF${CSV}`)
        expect(rest).toHaveLength(0)
        expect(a).toMatchObject({ name: '東京鐵塔', note: '夜景, "一定要"\n晚上去', mapUrl: TOWER })
        expect(a.lat).toBeCloseTo(35.6587, 3)
        expect(b).toMatchObject({ name: '放大頭針的點', lat: 33.5897, lng: 130.4111 })
    })
    it('不是 Google 的網址不收', () => {
        expect(parseListCsv('假的,,https://www.google.com.evil.example/maps/place/x\n假的,,javascript:alert(1)//https://www.google.com/maps/')).toHaveLength(0)
    })
    it('讀加星號的地點；評論、住家地址不算', () => {
        const at = (properties: object, c = [130.4, 33.59]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties })
        const out = parseStarredJson(JSON.stringify({ features: [
            at({ google_maps_url: 'http://maps.google.com/?cid=1', location: { name: '一蘭' } }),
            at({ google_maps_url: 'http://maps.google.com/?cid=2', location: { name: '評論過的店' }, five_star_rating_published: 5 }),
            at({ name: '住家', address: '某處' }),
            at({ google_maps_url: 'http://maps.google.com/?cid=3', location: { name: '沒座標的' } }, [0, 0]),
        ] }))
        expect(out.map(p => [p.name, p.lat])).toEqual([['一蘭', 33.59], ['沒座標的', undefined]])
        expect(out[0].mapUrl).toBe('https://maps.google.com/?cid=1')
        expect(parseStarredJson('{壞掉')).toEqual([])
    })
    it('讀 zip：每個 csv 是一張清單，重複的只留一個', async () => {
        for (const packed of [true, false]) {
            const lists = await readGmapsFiles([zip({ 'Takeout/已儲存/東京.csv': CSV + `東京鐵塔,,${TOWER},,\n`, 'Takeout/已儲存/空的.csv': '標題,附註,網址\n', 'Takeout/archive_browser.html': '<p>' }, packed)])
            expect(lists.map(l => [l.name, l.places.length])).toEqual([['東京', 2]])
        }
        await expect(readGmapsFiles([new File(['x'.repeat(50)], 'a.zip')])).rejects.toThrow()
    })
    it('換算來的位置導航用名稱，自己改過就用座標', () => {
        const [p] = parseListCsv(CSV)
        const e = { title: p.name, location: p.name, lat: p.lat, lng: p.lng, mapUrl: p.mapUrl } as never
        expect(isRoughPoint(e)).toBe(true)
        expect(directionsUrl(e)).toContain(encodeURIComponent('東京鐵塔'))
        expect(directionsUrl({ ...(e as object), lat: 35.6586 } as never)).toContain('35.6586')
    })
})
