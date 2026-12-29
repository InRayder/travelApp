import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendMornings } from '../lineMorning.js'

const store = new Map()
const ref = (path) => ({ path, get: async () => ({ data: () => store.get(path) }) })
const db = {
    doc: ref,
    collection: (col) => {
        const list = (ok = () => true) => ({ get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${col}/`) && ok(store.get(p))).map(p => ({ ref: ref(p), data: () => store.get(p) })) }) })
        return { ...list(), where: (f, _, v) => list(d => d[f] === v) }
    },
    runTransaction: (fn) => fn({ get: r => r.get(), set: (r, d) => { store.set(r.path, d) } }),
}
const flight = { title: '桃園→熊本', category: 'flight', time: '08:00', transports: [{ type: 'flight', depAirport: 'TPE', arrAirport: 'KMJ', dep: '08:00', arr: '11:10' }] }
let used, people, pushes, plan
const at = (s) => Date.parse(`${s}:00+09:00`)
const run = (s) => sendMornings(db, at(s), 'token')

beforeEach(() => {
    store.clear()
    used = 0; people = 4; pushes = []; plan = { type: 'limited', value: 200 }
    store.set('lineGroups/g1', { uid: 'amy', tripId: 't1', homeZone: 'Asia/Taipei', morning: true, chatId: 'C1', morningSent: '' })
    store.set('trips/t1', { title: '九州', startDate: '2027-01-04', ownerId: 'amy', memberIds: ['amy'], settings: { destination: { id: 'jp' } } })
    store.set('trips/t1/days/d0', { _i: 0, events: [flight] })
    store.set('trips/t1/days/d1', { _i: 1, events: [
        { title: '櫛田神社', time: '09:30', category: 'fun', lat: 33.593, lng: 130.41, notes: '備註X', booking: { code: 'CODE9' } },
        { title: '午餐', time: '12:00', category: 'food' }, { title: '水炊鍋', time: '18:30', category: 'food', cost: 9600 }] })
    vi.stubGlobal('fetch', async (url, init) => {
        if (url.endsWith('/members/count')) return Response.json({ count: people })
        if (url.endsWith('/quota')) return Response.json(plan)
        if (url.endsWith('/consumption')) return Response.json({ totalUsage: used })
        if (url.endsWith('/message/push')) { pushes.push(JSON.parse(init.body)); return Response.json({}) }
        if (url.includes('open-meteo')) return Response.json({ daily: { weather_code: [3], temperature_2m_max: [12], temperature_2m_min: [5], precipitation_probability_max: [10] } })
        return new Response('', { status: 500 })
    })
})

describe('群組早報', () => {
    it('7:30 到 10:00 送一次，隔天再送；只有重點', async () => {
        expect(await run('2027-01-05T07:20')).toBe(0)
        expect(await run('2027-01-05T07:32')).toBe(1)
        expect(await run('2027-01-05T07:37')).toBe(0)
        expect(pushes[0].to).toBe('C1')
        const c = JSON.stringify(pushes[0].messages)
        for (const x of ['Day 2', '09:30 第一站：櫛田神社', '今天 3 站，晚餐是水炊鍋', '櫛田神社：陰，5°–12°，降雨 10%', '"text":"阿琵 關早報"']) expect(c).toContain(x)
        expect(c).not.toMatch(/備註X|CODE9|9600/)
        store.set('lineGroups/g1', { ...store.get('lineGroups/g1'), morningSent: '' })
        expect(await run('2027-01-05T10:01')).toBe(0)
    })
    it('出發那天照家裡的時間；還沒出發、結束了不送', async () => {
        expect(await run('2027-01-03T08:40')).toBe(0)
        expect(await run('2027-01-04T07:40')).toBe(0)
        expect(await run('2027-01-04T08:32')).toBe(1)
        expect(await run('2027-01-06T07:40')).toBe(0)
    })
    it('免費則數用到 75% 就停；問不到用量也不送；沒有上限的方案照送', async () => {
        used = 147
        expect(await run('2027-01-05T07:40')).toBe(0)
        expect(store.get('lineGroups/g1').morningSent).toBe('')
        used = 146
        expect(await run('2027-01-05T07:40')).toBe(1)
        store.set('lineGroups/g1', { ...store.get('lineGroups/g1'), morningSent: '' })
        plan = { type: 'none' }; used = 9999
        expect(await run('2027-01-05T07:45')).toBe(1)
        expect(pushes).toHaveLength(2)
    })
    it('開的人不能編輯了、封存了、關掉了就不送', async () => {
        const main = store.get('trips/t1')
        store.set('trips/t1', { ...main, ownerId: 'ben' , members: {} })
        expect(await run('2027-01-05T07:40')).toBe(0)
        store.set('trips/t1', { ...main, archivedAt: 'x' })
        expect(await run('2027-01-05T07:40')).toBe(0)
        store.set('trips/t1', main)
        store.set('lineGroups/g1', { uid: 'amy', tripId: 't1' })
        expect(await run('2027-01-05T07:40')).toBe(0)
        expect(pushes).toEqual([])
    })
})
