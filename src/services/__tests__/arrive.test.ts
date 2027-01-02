// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const saved: Record<string, Map<string, any>> = { shots: new Map(), photos: new Map() }
let failWith: { name: string } | null = null
const req = (result: unknown) => { const r: any = { result }; setTimeout(() => r.onsuccess?.()); return r }
const storeOf = (n: string) => ({
    getAll: () => req([...saved[n].values()]), get: (k: string) => req(saved[n].get(k)), delete: (k: string) => { saved[n].delete(k) },
    put: (v: any, k?: string) => { structuredClone(v); if (!failWith) saved[n].set(k || v.id, v) },
})
vi.stubGlobal('indexedDB', { open: () => req({ transaction: () => {
    const tx: any = { error: failWith, objectStore: storeOf }
    setTimeout(() => (failWith ? tx.onabort?.() : tx.oncomplete?.()))
    return tx
} }) })
const city = vi.hoisted(() => ({ cities: [] as any[], regions: [] as any[] }))
vi.mock('../collection', () => ({ collection: { value: city } }))
vi.mock('../weather', () => ({ fetchDayWeather: async () => ({ label: '陰', hours: [] }) }))

import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { visitOf, hourOf, regionLine, townId } from '../../utils/arrive'
import { townOf } from '../../utils/weatherTown'
import { actual } from '../actual'
import { arrive, askArrival, askHere, askStop, deleteMyShots, deleteShot, diaryShots, doneDiary, dropLate, dropTripShots, moveShots, photoOf, replay, saveShot, shotOf, showFor } from '../arrive'

const stop = (o: Partial<Event> = {}) => ({ id: 'a', title: '金鱗湖', location: '', category: 'fun', time: '12:00', cost: 0, lat: 33.2665, lng: 131.3697, ...o }) as Event
const day = { date: '2027-01-05', time: '11:52', text: '11:52 到', demo: false }
const YUFUIN = 'city:jp:由布院'
const shoot = async () => { const s = await showFor(arrive.ask!, 'data:image/jpeg;base64,AA', null); await saveShot(s); arrive.ask = null; return s }

beforeEach(() => {
    setActivePinia(createPinia())
    useTripStore().id = 't1'
    localStorage.clear()
    for (const m of Object.values(saved)) m.clear()
    failWith = null
    city.cities = []; city.regions = []
    Object.assign(arrive, { uid: '', ask: null, show: null, shots: [], late: null, asked: [] })
    Object.assign(actual, { tripId: 't1', uid: '', stops: {} })
})

describe('第一次到', () => {
    it('別趟去過說「又來到」，這趟前幾天來過只說「到了」', () => {
        expect(visitOf([], '2027-01-05', 't1')).toBe('new')
        expect(visitOf([{ date: '2027-01-05', tripId: 't1' }], '2027-01-05', 't1')).toBe('new')
        expect(visitOf([{ date: '2027-01-04', tripId: 't1' }], '2027-01-05', 't1')).toBe('again')
        expect(visitOf([{ date: '2025-01-04', tripId: 't0' }], '2027-01-05', 't1')).toBe('back')
    })
    it('貼紙 id 和圖鑑一樣，縣市另外算', () => {
        expect(townId({ name: '由布院', country: 'jp' })).toBe(YUFUIN)
        expect(townId({ name: '山梨縣', country: 'jp' })).toBe('region:jp:山梨縣')
        expect(regionLine(townOf({ name: '首爾', country: 'kr' }))).toBe('韓國')
    })
    it('晚上拍的亮燈，讀不到亮度就看現在幾點', () => {
        expect([hourOf(30, 9), hourOf(80, 9), hourOf(160, 9), hourOf(null, 9)]).toEqual([21, 18, 12, 9])
    })
})

describe('按了到了', () => {
    it('第一次到就問，也留著當天補拍；同一座城市不再問', async () => {
        await askArrival({ event: stop(), ...day })
        expect(arrive.ask).toMatchObject({ stop: '金鱗湖', full: true, visit: 'new', town: { name: '由布院' } })
        expect(JSON.parse(localStorage.getItem('easy_trip_arrive_v1')!).late.town.name).toBe('由布院')
        arrive.ask = null
        await askArrival({ event: stop({ id: 'b', title: '湯之坪街道' }), ...day })
        expect(arrive.ask).toBeNull()
    })
    it('機場、飯店、沒有座標的不問；按了復原也不問', async () => {
        for (const e of [stop({ category: 'flight' }), stop({ category: 'transport' }), stop({ category: 'stay', title: '某某旅館' }), stop({ lat: undefined })]) await askArrival({ event: e, ...day })
        await askArrival({ event: stop(), ...day, still: () => false })
        expect(arrive.ask).toBeNull()
    })
    it('不同趟再來同一座城市，一樣會問；就算上一趟拍過', async () => {
        await askArrival({ event: stop(), ...day })
        await shoot()
        city.cities = [{ id: YUFUIN, places: [{ date: day.date, tripId: 't1' }], sticker: { date: day.date, tripId: 't1' } }]
        useTripStore().id = 't2'
        await askArrival({ event: stop({ id: 'z' }), ...day, date: '2027-06-01' })
        expect(arrive.ask).toMatchObject({ full: true, visit: 'back' })
        await shoot()
        arrive.ask = null
        await askArrival({ event: stop({ id: 'y' }), ...day, date: '2027-06-01' })
        expect(arrive.ask).toBeNull()
        expect(shotOf(YUFUIN)?.tripId).toBe('t2')
    })
    it('範例不留紀錄、不存照片，同一天第二站不問', async () => {
        await askArrival({ event: stop({ id: 'b' }), ...day, demo: true, before: [stop()] })
        expect(arrive.ask).toBeNull()
        await askArrival({ event: stop(), ...day, demo: true })
        await shoot()
        expect([arrive.late, arrive.shots.length, saved.shots.size]).toEqual([null, 0, 0])
    })
})

describe('拍好了', () => {
    it('照片存在裝置、補拍提醒收起來、圖鑑能重播', async () => {
        await askArrival({ event: stop(), ...day })
        const s = await shoot()
        expect(s).toMatchObject({ title: '由布院', region: '九州', wx: '陰' })
        expect(arrive.late).toBeNull()
        expect(await photoOf(shotOf(YUFUIN)!)).toBe('data:image/jpeg;base64,AA')
        await replay(s.town)
        expect(arrive.show).toMatchObject({ replay: true, photo: 'data:image/jpeg;base64,AA', date: day.date })
    })
    it('同一座城市的下一站只浮站名', async () => {
        await askArrival({ event: stop(), ...day })
        await shoot()
        await askStop(stop({ id: 'b', title: '湯之坪街道（午餐）' }), day.date, '13:00', false)
        expect(arrive.ask).toMatchObject({ full: false, stop: '湯之坪街道' })
        expect(await showFor(arrive.ask!, 'x', 90)).toMatchObject({ title: '湯之坪街道', region: '由布院', note: '' })
    })
    it('行程上沒有的城市：拍了才記成臨時多去，有座標才拿得到貼紙', async () => {
        expect(await askHere({ lat: 33.2833, lng: 131.4912 }, day.date, '15:00', false)).toBe(true)
        expect(actual.stops).toEqual({})
        await shoot()
        expect(Object.values(actual.stops)).toMatchObject([{ s: 'visited', x: true, t: '別府', la: 33.28, ln: 131.49, d: day.date }])
        // 再拍一次不會重複記
        await askHere({ lat: 33.2833, lng: 131.4912 }, day.date, '16:00', false)
        expect(arrive.ask).toMatchObject({ full: false })
        await shoot()
        expect(Object.keys(actual.stops)).toHaveLength(1)
    })
    it('存不下會說，動畫照播', async () => {
        await askArrival({ event: stop(), ...day })
        failWith = { name: 'QuotaExceededError' }
        await shoot()
        expect(arrive.shots).toEqual([])
        expect(useNotificationStore().notifications.slice(-1)[0]?.message).toContain('空間不夠')
    })
})

describe('日記和清除', () => {
    const two = async () => {
        await askArrival({ event: stop(), ...day })
        await shoot()
        await askStop(stop({ id: 'b', title: '湯之坪街道' }), day.date, '13:00', false)
        await shoot()
    }
    it('當天的都帶進日記；存好後短版刪掉，完整版留給重播', async () => {
        await two()
        expect(diaryShots('t1', day.date)).toHaveLength(2)
        expect(diaryShots('t1', '2027-01-06')).toHaveLength(0)
        await doneDiary(diaryShots('t1', day.date))
        expect(diaryShots('t1', day.date)).toHaveLength(0)
        expect([saved.shots.size, saved.photos.size]).toEqual([1, 1])
        expect(shotOf(YUFUIN)).toBeTruthy()
    })
    it('行程上傳後跟著搬；刪行程留下圖鑑那張；照片、帳號都能刪', async () => {
        await two()
        await moveShots('t1', 'cloud', 'me')
        expect(arrive.shots.every(s => s.tripId === 'cloud' && s.uid === 'me')).toBe(true)
        await dropTripShots('cloud')
        expect([...saved.shots.values()].map(s => s.full)).toEqual([true])
        await deleteMyShots('someone')
        expect(saved.shots.size).toBe(1)
        await deleteShot(YUFUIN)
        expect([saved.shots.size, saved.photos.size]).toEqual([0, 0])
    })
    it('不拍了就不再提醒', async () => {
        await askArrival({ event: stop(), ...day })
        arrive.ask = null
        dropLate()
        expect(JSON.parse(localStorage.getItem('easy_trip_arrive_v1')!).late).toBeNull()
        await askArrival({ event: stop(), ...day })
        expect(arrive.ask).toBeNull()
    })
})
