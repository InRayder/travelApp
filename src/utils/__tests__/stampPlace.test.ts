import { describe, it, expect } from 'vitest'
import { parsePhotoInfo } from '../photoInfo'
import { placeFromPhoto, stopAt } from '../stampPlace'
import type { Day } from '../../stores/types'

/** 組一段最小的 EXIF；前面塞一些別的資料，像真的照片一樣 */
function photo(o: { taken?: string; gps?: [string, number[], string, number[]]; le?: boolean }): ArrayBuffer {
    const le = o.le ?? true, buf = new ArrayBuffer(600), b = new Uint8Array(buf), T = 40, v = new DataView(buf, T)
    b.set([0x45, 0x78, 0x69, 0x66, 0, 0], T - 6)
    b.set(le ? [0x49, 0x49] : [0x4d, 0x4d], T)
    v.setUint16(2, 42, le)
    v.setUint32(4, 8, le)
    let data = 200
    const folder = (at: number, rows: [number, number, number, (p: number) => void, number][]) => {
        v.setUint16(at, rows.length, le)
        rows.forEach(([tag, type, count, put, size], i) => {
            const e = at + 2 + i * 12
            v.setUint16(e, tag, le); v.setUint16(e + 2, type, le); v.setUint32(e + 4, count, le)
            if (size <= 4) put(e + 8)
            else { v.setUint32(e + 8, data, le); put(data); data += size }
        })
    }
    const str = (s: string) => (p: number) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)) }
    const dms = (n: number[]) => (p: number) => n.forEach((x, i) => { v.setUint32(p + i * 8, Math.round(x * 100), le); v.setUint32(p + i * 8 + 4, 100, le) })
    const long = (n: number) => (p: number) => v.setUint32(p, n, le)
    folder(8, [...(o.taken ? [[0x8769, 4, 1, long(60), 4] as any] : []), ...(o.gps ? [[0x8825, 4, 1, long(100), 4] as any] : [])])
    if (o.taken) folder(60, [[0x9003, 2, 20, str(o.taken), 20]])
    if (o.gps) folder(100, [[1, 2, 2, str(o.gps[0]), 2], [2, 5, 3, dms(o.gps[1]), 24], [3, 2, 2, str(o.gps[2]), 2], [4, 5, 3, dms(o.gps[3]), 24]])
    return buf
}
const ev = (title: string, time: string, lat?: number, lng?: number, more = {}) => ({ title, location: '', time, category: 'fun', cost: 0, lat, lng, ...more })
const days = [
    { events: [ev('小倉城', '09:30', 33.8846, 130.8742), ev('門司港', '11:00', 33.9455, 130.9620, { endTime: '12:30' }), ev('電車', '12:40', 1, 1, { category: 'transport' }), ev('唐戶市場', '14:00')] },
    { events: [ev('太宰府天滿宮', '10:00', 33.5215, 130.5349)] },
] as unknown as Day[]

describe('照片資訊', () => {
    it('讀出拍攝時間和位置，兩種位元組順序都可以', () => {
        for (const le of [true, false]) {
            const r = parsePhotoInfo(photo({ taken: '2027:01:04 11:20:05', gps: ['N', [33, 56, 43.8], 'E', [130, 57, 43.2]], le }))
            expect(r).toMatchObject({ date: '2027-01-04', minutes: 680 })
            expect(r.lat).toBeCloseTo(33.9455, 3)
            expect(r.lng).toBeCloseTo(130.962, 3)
        }
        expect(parsePhotoInfo(photo({ gps: ['S', [33, 0, 0], 'W', [70, 0, 0]] }))).toMatchObject({ lat: -33, lng: -70 })
    })
    it('位置被拿掉、沒有資訊、檔案不完整都不會出錯', () => {
        expect(parsePhotoInfo(photo({ taken: '2027:01:04 11:20:05', gps: ['N', [0, 0, 0], 'E', [0, 0, 0]] }))).toEqual({ date: '2027-01-04', minutes: 680 })
        expect(parsePhotoInfo(photo({ taken: '0000:00:00 00:00:00' }))).toEqual({})
        expect(parsePhotoInfo(new ArrayBuffer(10))).toEqual({})
        expect(parsePhotoInfo(photo({ taken: '2027:01:04 11:20:05' }).slice(0, 60))).toEqual({})
    })
})

describe('印章的地點', () => {
    it('有位置就用照片的，名字取附近的站，沒有站就取城市', () => {
        expect(placeFromPhoto({ lat: 33.946, lng: 130.9622 }, days, '2027-01-04')).toEqual({ lat: 33.946, lng: 130.9622, name: '門司港', source: 'photo' })
        expect(placeFromPhoto({ lat: 35.6586, lng: 139.7454 }, days, '2027-01-04')).toMatchObject({ name: '東京', source: 'photo' })
    })
    it('只有時間時，用行程推測那時在哪一站', () => {
        expect(placeFromPhoto({ date: '2027-01-04', minutes: 12 * 60 }, days, '2027-01-04')).toMatchObject({ name: '門司港', source: 'time' })
        expect(placeFromPhoto({ date: '2027-01-05', minutes: 11 * 60 }, days, '2027-01-04')).toMatchObject({ name: '太宰府天滿宮' })
    })
    it('對不上就不猜：行程外的日期、還沒開始、已經離開、那一站沒有座標', () => {
        expect(stopAt(days, '2027-01-04', '2026-12-24', 700)).toBeNull()
        expect(stopAt(days, '2027-01-04', '2027-01-04', 8 * 60)).toBeNull()
        expect(stopAt(days, '2027-01-04', '2027-01-04', 13 * 60 + 30)).toBeNull()
        expect(stopAt(days, '2027-01-04', '2027-01-04', 14 * 60 + 30)).toBeNull()
        expect(placeFromPhoto({}, days, '2027-01-04')).toBeNull()
    })
})
