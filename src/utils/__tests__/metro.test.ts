import { beforeAll, describe, expect, it } from 'vitest'
import { METRO_CITIES } from '../../data/metro'
// @ts-ignore 產生工具的設定，沒有型別
import { CITIES } from '../../../scripts/metro-lines.mjs'
import { distanceKm } from '../../services/tripCheck'
import type { Transport } from '../../stores/types'
import { findRides, lineOf, loadMetro, metroCityOf, rideLabel, slicePath, type MetroLine, type Pt } from '../metro'

let lines: MetroLine[]
beforeAll(async () => { lines = await METRO_CITIES.find(c => c.id === 'fukuoka')!.load() })

const HOTEL: Pt = [33.5902, 130.4284]
const RAMEN: Pt = [33.5931, 130.4045]
const metro = (x: Partial<Transport> = {}): Transport => ({ type: 'public', line: '機場線', ...x })
const names = (r: { from: { name: string }; to: { name: string } }[]) => r.map(x => `${x.from.name}→${x.to.name}`)

describe('捷運路網資料', () => {
    it.each(METRO_CITIES.map(c => [c.id, c] as const))('%s：軌道連續、車站在軌道上、都在範圍內', async (_, city) => {
        const [s, w, n, e] = city.box
        for (const line of await city.load()) {
            expect(line.color).toMatch(/^#[0-9A-F]{6}$/i)
            for (const [lat, lng] of [...line.tracks.flat(), ...line.stations.map(x => x.at)]) {
                expect(lat > s && lat < n && lng > w && lng < e).toBe(true)
            }
            const d = (a: Pt, b: Pt) => distanceKm({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] })!
            line.tracks.forEach(t => t.slice(1).forEach((p, i) => expect(d(t[i], p)).toBeLessThan(7)))
            line.stations.forEach(st => expect(Math.min(...line.tracks.map(t => d(slicePath(t, st.at, st.at)[0], st.at))), `${line.name} ${st.name}`).toBeLessThan(0.4))
        }
    })
})

it('產生工具的設定和 App 登記的城市一致，站數也對', async () => {
    expect(METRO_CITIES.map(c => c.id).sort()).toEqual(Object.keys(CITIES).sort())
    for (const c of METRO_CITIES) {
        expect(c.box).toEqual(CITIES[c.id].box)
        const got = await loadMetro(c)
        expect(got.map(l => `${l.code} ${l.stations.length}`)).toEqual(CITIES[c.id].lines.map((l: any) => `${l.code} ${l.count}`))
        expect(new Set(got.map(l => l.code)).size).toBe(got.length)
    }
})

describe('大城市', () => {
    const ride = async (id: string, note: string, line: string) => {
        const lines = await loadMetro(METRO_CITIES.find(c => c.id === id)!)
        const [r] = findRides([{ type: 'public', line, note }], [0, 0], [0, 0], lines)
        const len = r?.path.slice(1).reduce((n, p, i) => n + distanceKm({ lat: r.path[i][0], lng: r.path[i][1] }, { lat: p[0], lng: p[1] })!, 0)
        return r && { from: r.from.name, to: r.to.name, km: Math.round(len) }
    }

    it('環狀線走比較近的那邊，跨過接頭也一樣', async () => {
        // 起點接在東京站：上野到品川要經過接頭
        expect(await ride('tokyo', '上野 → 品川', 'JR 山手線')).toEqual({ from: '上野', to: '品川', km: 10 })
        expect(await ride('tokyo', '品川 → 上野', '山手線')).toEqual({ from: '品川', to: '上野', km: 10 })
        expect((await ride('tokyo', '新宿 → 渋谷', '山手線'))!.km).toBeLessThan(5)
        expect((await ride('osaka', '大阪 → 天王寺', '大阪環狀線'))!.km).toBeLessThan(12)
    })

    it('支線和主線分得開，要換支線的不畫', async () => {
        expect(await ride('taipei', '新北投 → 北投', '淡水信義線')).toMatchObject({ km: 1 })
        expect(await ride('taipei', '蘆洲 → 東門', '中和新蘆線')).toMatchObject({ from: '蘆洲' })
        expect(await ride('taipei', '蘆洲 → 迴龍', '中和新蘆線')).toBeUndefined()
    })

    it('中文、當地文字、不同漢字寫法的站名和路線名都認得', async () => {
        expect(await ride('osaka', '難波 → 梅田', '御堂筋線')).toMatchObject({ from: 'なんば', to: '梅田' })
        expect(await ride('tokyo', '新宿 → 銀座', '丸ノ内線')).toMatchObject({ to: '銀座' })
        expect(await ride('tokyo', '澀谷 → 淺草', '銀座線')).toMatchObject({ from: '渋谷', to: '浅草' })
        expect(await ride('seoul', '홍대입구 → 시청', '2호선')).toMatchObject({ from: '弘大入口', to: '市廳' })
        expect(await ride('taipei', '臺北車站 → 西門', '藍線')).toMatchObject({ from: '台北車站' })
        expect(await ride('taipei', '台北車站 → 機場第一航廈', '機場捷運')).toBeTruthy()
    })

    it('西武新宿線不會當成都營新宿線', async () => {
        expect(await ride('tokyo', '新宿 → 神保町', '西武新宿線')).toBeUndefined()
    })
})

describe('從交通段找出要搭的捷運', () => {
    it('中文、日文、連業者一起寫的路線名都認得', () => {
        for (const line of ['機場線', '空港線', '福岡市地下鉄空港線', '地鐵 機場線（往姪濱）']) expect(lineOf(metro({ line }), lines)?.code).toBe('K')
        expect(lineOf(metro({ line: '七隈線' }), lines)?.code).toBe('N')
    })

    it('別的鐵路、沒寫、一格寫兩條、計程車都不算', () => {
        for (const line of ['鹿兒島本線', undefined, '機場線、七隈線']) expect(lineOf(metro({ line }), lines)).toBeNull()
        expect(lineOf(metro({ type: 'taxi' }), lines)).toBeNull()
    })

    it('沒寫車站時找最近的，並標明是推測', () => {
        const [r] = findRides([metro({ duration: 5 }), { type: 'walk' }], HOTEL, RAMEN, lines)
        expect(r.to.name).toBe('中洲川端')
        expect(r.guessed).toBe(true)
        expect(rideLabel(r)).toBe('機場線・5 分')
    })

    it('備註寫了上下車站就照寫的，漢字寫法不同也可以', () => {
        const [r] = findRides([metro({ note: '博多 → 中洲川端，2 站' })], HOTEL, RAMEN, lines)
        expect(names([r])).toEqual(['博多→中洲川端'])
        expect(r.guessed).toBe(false)
        expect(names(findRides([metro({ line: '七隈線', note: '藥院 → 天神南' })], RAMEN, RAMEN, lines))).toEqual(['薬院→天神南'])
    })

    it('軌道照搭車方向，兩頭接在上下車站附近', () => {
        const [r] = findRides([metro({ note: '福岡空港 → 博多' })], [33.5859, 130.4507], HOTEL, lines)
        expect(r.path[0][1]).toBeGreaterThan(r.path[r.path.length - 1][1])
        expect(r.path.length).toBeGreaterThan(5)
    })

    it('轉乘一次：找得到換車的站', () => {
        const rides = findRides([metro({ line: '箱崎線' }), metro({ line: '機場線' })], [33.6152, 130.4199], [33.5901, 130.3788], lines)
        expect(names(rides)).toEqual(['箱崎宮前→中洲川端', '中洲川端→大濠公園'])
    })

    it('中間搭了公車、上下車同一站、離車站太遠都不畫', () => {
        expect(findRides([metro(), { type: 'public', line: '100 円循環巴士' }], HOTEL, RAMEN, lines)).toEqual([])
        expect(findRides([metro()], RAMEN, RAMEN, lines)).toEqual([])
        expect(findRides([metro()], HOTEL, [33.55, 130.46], lines)).toEqual([])
        expect(findRides(undefined, HOTEL, RAMEN, lines)).toEqual([])
    })

    it('用起訖時間算分鐘，跨午夜也對', () => {
        expect(rideLabel(findRides([metro({ dep: '23:58', arr: '00:03' })], HOTEL, RAMEN, lines)[0])).toBe('機場線・5 分')
        expect(rideLabel(findRides([metro()], HOTEL, RAMEN, lines)[0])).toBe('機場線')
    })

    it('不在路網附近的行程不會去載入', () => {
        expect(metroCityOf(HOTEL, RAMEN)?.id).toBe('fukuoka')
        expect(metroCityOf(HOTEL, [33.2665, 131.369])).toBeNull()
    })
})
