import { afterEach, describe, expect, it, vi } from 'vitest'
import { DESTINATION_PRESETS } from '../../../src/data/destinations'
import { taxiLang } from '../../../shared/taxi.js'
import { readText } from '../lineCore.js'
import { hereZone, readMeet } from '../lineMeet.js'
import { backReply, weatherReply } from '../lineTrip.js'

const JP = 'Asia/Tokyo'
const at = (s) => Date.parse(`${s}:00+09:00`)
const NOON = at('2027-01-05T14:10')

describe('看懂約集合的句子', () => {
    const set = (t, now = NOON) => { const m = readMeet(t, now, JP); return m?.type === 'set' ? [m.place, new Date(m.at + 9 * 3600_000).toISOString().slice(5, 16)] : m }
    it('時間和地點', () => {
        expect(set('17:30 鋼彈前面集合')).toEqual(['鋼彈前面', '01-05T17:30'])
        expect(set('集合 17：30 鋼彈前面')).toEqual(['鋼彈前面', '01-05T17:30'])
        expect(set('約下午5點半在一蘭門口集合喔！')).toEqual(['一蘭門口', '01-05T17:30'])
        expect(set('5點 2樓電梯口集合')).toEqual(['2樓電梯口', '01-05T17:00'])
        expect(set('五點二十分車站集合')).toEqual(['車站', '01-05T17:20'])
        expect(set('十五分鐘後大廳集合')).toEqual(['大廳', '01-05T14:25'])
        expect(set('三點車站會合')).toEqual(['車站', '01-05T15:00'])
        expect(set('30分鐘後大廳集合')).toEqual(['大廳', '01-05T14:40'])
        expect(set('半小時後在這裡集合')).toEqual(['這裡', '01-05T14:40'])
        expect(set('改到 18:00 集合')).toEqual(['', '01-05T18:00'])
    })
    it('早上下午沒寫清楚：挑接下來最近的；明天的早上算早上', () => {
        expect(set('9點大廳集合')).toEqual(['大廳', '01-05T21:00'])
        expect(set('9點大廳集合', at('2027-01-05T22:00'))).toEqual(['大廳', '01-06T09:00'])
        expect(set('09:00 大廳集合')).toEqual(['大廳', '01-06T09:00'])
        expect(set('明天9點大廳集合')).toEqual(['大廳', '01-06T09:00'])
        expect(set('明天3點大廳集合')).toEqual(['大廳', '01-06T15:00'])
        expect(set('明早8點大廳集合')).toEqual(['大廳', '01-06T08:00'])
        expect(set('12點大廳集合', at('2027-01-05T10:00'))).toEqual(['大廳', '01-05T12:00'])
        expect(set('今天早上9點大廳集合')).toEqual({ type: 'past' })
        expect(set('後天9點大廳集合')).toEqual({ type: 'far' })
    })
    it('是在問、不是在約', () => {
        for (const t of ['集合', '幾點集合', '17:30 在哪集合？', '17:30集合嗎', '25:00 大廳集合', '拉麵 1200', '今天', 'https://a.com/17:30 集合', '集合\n17:30 大廳']) expect(readMeet(t, NOON, JP), t).toBeNull()
    })
    it('回報和取消', () => {
        expect(readMeet('我到了！', NOON, JP)).toEqual({ type: 'here' })
        expect(readMeet('會晚到', NOON, JP)).toEqual({ type: 'late', min: 0 })
        expect(readMeet('我會晚 15 分鐘', NOON, JP)).toEqual({ type: 'late', min: 15 })
        expect(readMeet('會晚半小時', NOON, JP)).toEqual({ type: 'late', min: 30 })
        expect(readMeet('取消集合', NOON, JP)).toEqual({ type: 'cancel' })
        for (const t of ['晚安', '晚', '晚餐', '到了沒', '什麼時候到了']) expect(readMeet(t, NOON, JP), t).toBeNull()
    })
})

const fly = (dep, arr, a, b) => ({ title: `${dep}→${arr}`, category: 'flight', time: a, endTime: b, transports: [{ type: 'flight', depAirport: dep, arrAirport: arr, dep: a, arr: b }] })
const trip = (over = {}) => ({
    title: '九州', startDate: '2027-01-04', destinationId: 'jp', main: {}, days: [
        { events: [fly('TPE', 'FUK', '08:00', '11:10'), { title: '博多飯店', category: 'stay', time: '15:00', lat: 33.59, lng: 130.42, stayInfo: { startDate: '2027-01-04', endDate: '2027-01-06' } }] },
        { events: [{ title: '門司港', category: 'fun', time: '10:00', lat: 33.9443, lng: 130.9575 }, { title: '渡輪', category: 'fun', time: '16:00', lat: 33.95, lng: 130.96 }], lastTrain: { time: '23:58', line: '機場線' } },
        { events: [fly('FUK', 'TPE', '12:00', '14:00')] },
    ], ...over,
})

describe('約的人在哪個時區', () => {
    it('還沒飛到、已經回來用家裡的時間', () => {
        const z = (s) => hereZone(trip(), at(s), 'Asia/Taipei')
        expect(z('2027-01-03T20:00')).toBe('Asia/Taipei')
        expect(z('2027-01-04T07:00')).toBe('Asia/Taipei')
        expect(z('2027-01-04T13:00')).toBe(JP)
        expect(z('2027-01-06T10:00')).toBe(JP)
        expect(z('2027-01-06T18:00')).toBe('Asia/Taipei')
    })
})

describe('回飯店', () => {
    const back = (s, t = trip()) => { const r = backReply(t, { now: at(s), origin: 'https://app.test', homeZone: 'Asia/Taipei' }); return r.text || JSON.stringify(r) }
    it('末班車倒數；過了午夜還是看前一晚；開走了會說', () => {
        expect(back('2027-01-05T22:38')).toMatch(/博多飯店.*末班車 23:58.*機場線.*還有 1 小時 20 分鐘/)
        expect(back('2027-01-06T00:30')).toMatch(/博多飯店.*末班車 23:58.*已經開走了/)
        expect(back('2027-01-04T20:00')).toContain('末班車還沒查')
        expect(back('2027-01-06T10:00')).toContain('最後一天')
        expect(back('2027-01-01T10:00')).toContain('第一晚')
        expect(back('2027-01-10T10:00')).toContain('已經結束')
    })
})

describe('天氣和警報', () => {
    afterEach(() => vi.unstubAllGlobals())
    const box = [[130.9, 33.9], [131, 33.9], [131, 34], [130.9, 34], [130.9, 33.9]]
    const report = (kinds) => [{ reportDatetime: '2027-01-05T09:00:00+09:00', warning: { class20Items: [{ areaCode: '4010100', kinds }] } }]
    function net({ kinds = [], fail = '' } = {}) {
        const calls = []
        vi.stubGlobal('fetch', async (url) => {
            calls.push(url)
            if (fail && url.includes(fail)) return new Response('', { status: 500 })
            if (url.includes('open-meteo')) return Response.json({ daily: { weather_code: [61], temperature_2m_max: [8.2], temperature_2m_min: [3.4], precipitation_probability_max: [70] } })
            if (url.endsWith('class20relm.json')) return Response.json({ 4010100: { name: '北九州市', sw: [33.9, 130.9], ne: [34, 131] } })
            if (url.endsWith('4010100.json')) return Response.json({ features: [{ geometry: { type: 'Polygon', coordinates: [box] } }] })
            if (url.endsWith('area.json')) return Response.json({ class20s: { 4010100: { name: '北九州市', parent: 'c15' } }, class15s: { c15: { parent: 'c10' } }, class10s: { c10: { parent: '400000' } } })
            if (url.endsWith('map_time.json')) return Response.json({ latestControlDatetime: '2027-01-05T09:00:00+09:00' })
            if (url.endsWith('400000.json')) return Response.json(report(kinds))
            throw new Error(url)
        })
        return calls
    }
    const ask = async (said, s, t = trip()) => { const r = await weatherReply(t, { now: at(s), origin: 'https://app.test', said, homeZone: 'Asia/Taipei' }); return r.text || JSON.stringify(r) }

    it('明天的：同一帶只查一次天氣，警報寫會影響哪幾站', async () => {
        const calls = net({ kinds: [{ code: '05', status: '発表' }, { code: '14', status: '発表' }] })
        const r = await ask('明天天氣', '2027-01-04T20:00')
        expect(r).toMatch(/Day 2.*門司港.*下雨　3°–8°　降雨 70%/)
        expect(r).toMatch(/北九州市：暴風警報.*會影響：門司港、渡輪.*打雷注意報（北九州市）/)
        // 門司港、渡輪是同一帶；飯店另外一個
        expect(calls.filter(u => u.includes('open-meteo'))).toHaveLength(2)
    })
    it('沒有警報、查不到，講的不一樣', async () => {
        net()
        expect(await ask('天氣', '2027-01-05T09:30')).toContain('現在沒有對這幾站發警報')
        net({ fail: '400000' })
        const r = await ask('天氣', '2027-01-05T09:30')
        expect(r).toContain('不代表沒有')
        expect(r).not.toContain('現在沒有對這幾站')
        net({ fail: 'open-meteo' })
        expect(await ask('天氣', '2027-01-05T09:30')).toContain('現在查不到天氣')
    })
    it('還很久、已經不在行程裡、日本以外', async () => {
        const calls = net()
        expect(await ask('天氣', '2026-12-10T09:00')).toContain('還有 25 天才出發')
        expect(await ask('後天天氣', '2027-01-05T09:00')).toContain('不在這趟行程')
        expect(await ask('天氣', '2027-01-01T09:00')).not.toContain('氣象廳')
        const tw = trip({ destinationId: 'tw', days: [{ events: [{ title: '台北車站', time: '20:00', lat: 25.05, lng: 121.52 }] }] })
        expect(await ask('天氣', '2027-01-04T09:00', tw)).not.toContain('氣象廳')
        expect(calls.some(u => u.includes('jma'))).toBe(false)
    })
})

it('問法和語言對照', () => {
    const ask = (t) => readText(t).ask
    expect(['明天天氣', '回飯店', '末班車幾點', '給司機看', '附近有什麼', '今天住哪', '飯店在哪'].map(ask)).toEqual(['weather', 'back', 'back', 'taxi', 'near', 'stay', 'stay'])
    for (const p of DESTINATION_PRESETS) expect(taxiLang(p.id), p.id).toBe(p.language.split('-')[0])
})
