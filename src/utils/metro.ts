/**
 * 捷運路網：從行程的交通段，找出搭哪一條線、在哪站上下車、中間沿著哪段軌道。
 * 行程只記了路線名稱；備註有寫「博多 → 天神」就照寫的，沒寫就找那條線上離兩站最近的車站。
 */
import { METRO_CITIES, type MetroCity } from '../data/metro'
import type { Transport } from '../stores/types'
import { distanceKm } from '../services/tripCheck'

/** [緯度, 經度] */
export type Pt = [number, number]
export interface MetroStation {
    name: string
    /** 另一種寫法：韓國是韓文，日本是中文 */
    alt?: string
    at: Pt
}
export interface MetroLine {
    code: string
    name: string
    aliases: string[]
    color: string
    /** 每條路徑從頭走到尾；有支線就不只一條，共用的部分會重複 */
    tracks: Pt[][]
    /** tracks 第一條是環狀線，頭尾相接 */
    loop?: boolean
    stations: MetroStation[]
}
export interface MetroRide {
    line: MetroLine
    from: MetroStation
    to: MetroStation
    path: Pt[]
    minutes: number | null
    /** 上下車站是照距離猜的 */
    guessed: boolean
    /** 途中經過、不用下車的站 */
    via: MetroStation[]
    /** 上車前、下車後還搭了別的車（公車、JR、飛機），不是走路過去的 */
    otherBefore: boolean
    otherAfter: boolean
}

/** 離車站超過這個距離，就不猜是從那站上下車 */
const MAX_WALK_KM = 2
/** 兩條線的車站在這個距離內可以轉乘（天神和天神南約 460 公尺） */
const TRANSFER_KM = 0.6

const km = (a: Pt, b: Pt) => distanceKm({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] })!

const cache = new Map<string, Promise<MetroLine[]>>()
export function loadMetro(city: MetroCity): Promise<MetroLine[]> {
    if (!cache.has(city.id)) {
        cache.set(city.id, city.load().catch(e => {
            cache.delete(city.id)
            console.warn('捷運路網載入失敗', e)
            return []
        }))
    }
    return cache.get(city.id)!
}

const inBox = ([s, w, n, e]: MetroCity['box'], [lat, lng]: Pt) => lat >= s && lat <= n && lng >= w && lng <= e
/** 這段交通可能搭到哪幾個城市的捷運（機場、郊區的站可能在範圍外一點）；跨城市時兩邊都算，例如先搭地鐵到車站再換特急 */
export function metroCitiesOf(a: Pt, b: Pt): MetroCity[] {
    const has = (p: Pt) => ({ box: [s, w, n, e] }: MetroCity) => inBox([s - 0.02, w - 0.02, n + 0.02, e + 0.02], p)
    const both = METRO_CITIES.find(c => has(a)(c) && has(b)(c))
    return both ? [both] : [a, b].flatMap(p => METRO_CITIES.find(has(p)) ?? [])
}

/** 日文漢字和繁體、全形半形、大小寫當成一樣；「丸ノ内、丸の内、丸之內」也一樣 */
const VARIANTS = new Map('薬藥 呉吳 県縣 庁廳 号號 鉄鐵 桜櫻 沢澤 駅站 渋澀 浜濱 横橫 広廣 蔵藏 斎齋 楽樂 営營 内內 戸戶 浅淺 豊豐 条條 国國 辺邊 関關 栄榮 臺台 会會 円圓 黒黑 両兩 麹麴 芸藝 宝寶 学學 団團 売賣 塩鹽 霊靈 亀龜 歩步 竜龍 穂穗 温溫 稲稻 万萬 満滿 瀬瀨 恵惠 児兒 歳歲 緑綠 环環 伝傳 剣劍 桟棧 粋粹 図圖 実實 経經 来來 鴬鶯 観觀 総總 縄繩 駄馱 ノ之 の之 ヶ個 ケ個'.split(' ').map(p => [p[0], p[1]]))
const norm = (s: string) => [...s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')].map(c => VARIANTS.get(c) ?? c).join('')

const GENERIC = /^(.{0,4}(地鐵|捷運|地下鐵)|metro|subway)?$/

/** 這段交通搭的是哪條線；沒寫、對不到、或一格寫了好幾條時回傳 null */
export function lineOf(t: Transport, lines: MetroLine[]): MetroLine | null {
    if (t.type !== 'public' && t.type !== 'express') return null
    const hitsIn = (s = '') => lines.filter(l => [l.name, ...l.aliases].some(n => norm(s).includes(norm(n))))
    let hits = hitsIn(t.line)
    // 路線只寫「地鐵」或沒寫時，看備註有沒有寫是哪條線；寫了別的車（公車）就不看，備註可能在講下一段
    if (!hits.length && GENERIC.test(norm(t.line || ''))) hits = hitsIn(t.note)
    return hits.length === 1 ? hits[0] : null
}

/** 備註或路線寫了「博多 → 中洲川端」時，照寫的上下車 */
function writtenStops(t: Transport, line: MetroLine): [MetroStation, MetroStation] | null {
    for (const raw of [t.note, t.line]) {
        const parts = norm(raw || '').split(/→|->|—>|~|～|到/)
        if (parts.length !== 2) continue
        // 名稱長的先比，「天神南」才不會被當成「天神」
        const byLength = [...line.stations].sort((a, b) => b.name.length - a.name.length)
        const [from, to] = parts.map(p => byLength.find(s => [s.name, s.alt].some(n => n && p.includes(norm(n)))))
        if (from && to && from !== to) return [from, to]
    }
    return null
}

const nearest = (line: MetroLine, p: Pt): MetroStation | null => {
    const s = line.stations.reduce((best, x) => (km(x.at, p) < km(best.at, p) ? x : best))
    return km(s.at, p) <= MAX_WALK_KM ? s : null
}

const lengthOf = (path: Pt[]) => path.slice(1).reduce((sum, p, i) => sum + km(path[i], p), 0)

/** 點在折線上最近的位置：在第幾段、那個點、差多遠 */
function locate(path: Pt[], p: Pt) {
    const k = Math.cos((p[0] * Math.PI) / 180)
    let best = { i: 0, at: path[0], d: Infinity }
    for (let i = 0; i < path.length - 1; i++) {
        const [a, b] = [path[i], path[i + 1]]
        const dx = b[0] - a[0], dy = (b[1] - a[1]) * k, len = dx * dx + dy * dy
        const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * k * dy) / len)) : 0
        const at: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        const d = km(at, p)
        if (d < best.d) best = { i, at, d }
    }
    return best
}

/** 折線上從 a 到 b 的那一段（軌道的點很疏，頭尾要算到線段中間） */
export function slicePath(path: Pt[], a: Pt, b: Pt): Pt[] {
    const s = locate(path, a), e = locate(path, b)
    const back = s.i > e.i || (s.i === e.i && km(path[s.i], s.at) > km(path[e.i], e.at))
    const [x, y] = back ? [e, s] : [s, e]
    const part = [x.at, ...path.slice(x.i + 1, y.i + 1), y.at]
    return back ? part.reverse() : part
}

/** 軌道離車站多遠以內，算有經過這一站（OSM 的車站點有時標在站房） */
const ON_TRACK_KM = 0.4

/** 兩站之間沿著軌道的路徑：挑兩站都有經過的那條，環狀線走比較近的那邊；要換支線的話回傳空的 */
export function ridePath(line: MetroLine, a: Pt, b: Pt): Pt[] {
    const ways = line.tracks.flatMap((track, i) => {
        if (locate(track, a).d > ON_TRACK_KM || locate(track, b).d > ON_TRACK_KM) return []
        const direct = slicePath(track, a, b)
        if (!line.loop || i > 0) return [direct]
        // 另一邊：從 a 走到接頭，再從接頭走到 b
        const end = track[track.length - 1], s = locate(track, a), e = locate(track, b)
        const forward = s.i < e.i || (s.i === e.i && km(track[s.i], s.at) <= km(track[e.i], e.at))
        const around = forward
            ? [s.at, ...track.slice(0, s.i + 1).reverse(), ...track.slice(e.i + 1).reverse(), e.at]
            : [s.at, ...track.slice(s.i + 1), end, ...track.slice(0, e.i + 1), e.at]
        return [direct, around]
    })
    return ways.length ? ways.reduce((x, y) => (lengthOf(y) < lengthOf(x) ? y : x)) : []
}

const clock = (s?: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s || '')
    return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
function minutesOf(t: Transport): number | null {
    if (t.duration) return t.duration
    const dep = clock(t.dep), arr = clock(t.arr)
    return dep == null || arr == null || dep === arr ? null : (arr - dep + 1440) % 1440
}

/** 連續幾段捷運：每段從哪站到哪站。寫了的照寫，沒寫的頭尾用 start、end，中間找最順的轉乘站；排不出來回傳 null */
function planRun(run: MetroLine[], written: ([MetroStation, MetroStation] | null)[], start: MetroStation | null, end: MetroStation | null) {
    interface Way { cost: number; stops: [MetroStation, MetroStation][] }
    let ways: Way[] = [{ cost: 0, stops: [] }]
    for (let i = 0; i < run.length; i++) {
        const w = written[i], last = i === run.length - 1
        const froms = w ? [w[0]] : i === 0 ? [start] : run[i] === run[i - 1] ? [] : run[i].stations
        const tos = w ? [w[1]] : last ? [end] : run[i].stations
        const byStop = new Map<MetroStation, Way>()
        for (const way of ways) {
            const prev = way.stops[way.stops.length - 1]?.[1]
            for (const from of froms) {
                if (!from) continue
                const walk = prev ? km(prev.at, from.at) : 0
                // 兩邊的站都是寫的，就算遠也照寫的
                if (walk > TRANSFER_KM && !(w && written[i - 1])) continue
                for (const to of tos) {
                    if (!to || to === from) continue
                    // 走路轉乘比坐車累，多算幾倍
                    const cost = way.cost + walk * 4 + km(from.at, to.at)
                    if (cost < (byStop.get(to)?.cost ?? Infinity)) byStop.set(to, { cost, stops: [...way.stops, [from, to]] })
                }
            }
        }
        ways = [...byStop.values()]
    }
    return ways.length ? ways.reduce((x, y) => (y.cost < x.cost ? y : x)).stops : null
}

/**
 * 從 a 到 b 的交通裡，搭捷運的每一段。
 * 中間還搭了別的車（公車、JR）時，只回傳知道在哪站上下車的捷運段，其他的不猜。
 */
export function findRides(transports: Transport[] | undefined, a: Pt, b: Pt, lines: MetroLine[]): MetroRide[] {
    const legs = (transports || []).filter(t => t.type !== 'walk')
    // 「搭捷運去機場＋飛機」的地點通常是出發的機場，所以飛機前那段的終點就是 b
    while (legs[legs.length - 1]?.type === 'flight') legs.pop()
    const on = legs.map(t => lineOf(t, lines))
    const written = legs.map((t, i) => on[i] && writtenStops(t, on[i]!))

    const found: { leg: number; from: MetroStation; to: MetroStation; path: Pt[] }[] = []
    const add = (leg: number, [from, to]: [MetroStation, MetroStation]) => {
        const path = ridePath(on[leg]!, from.at, to.at)
        if (path.length > 1) found.push({ leg, from, to, path })
    }
    for (let s = 0; s < legs.length; s++) {
        if (!on[s]) continue
        let e = s
        while (on[e + 1]) e++
        const run = on.slice(s, e + 1) as MetroLine[]
        const stops = planRun(run, written.slice(s, e + 1), s === 0 ? nearest(run[0], a) : null, e === legs.length - 1 ? nearest(run[run.length - 1], b) : null)
        // 整串排不出來時，至少畫有寫上下車站的那幾段
        for (let i = s; i <= e; i++) {
            const pair = stops ? stops[i - s] : written[i]
            if (pair) add(i, pair)
        }
        s = e
    }
    return found.map(({ leg, from, to, path }, i) => ({
        line: on[leg]!, from, to, path, minutes: minutesOf(legs[leg]), guessed: !written[leg],
        via: on[leg]!.stations.filter(x => x !== from && x !== to && locate(path, x.at).d < 0.15),
        otherBefore: leg !== (i ? found[i - 1].leg + 1 : 0),
        otherAfter: leg !== (found[i + 1]?.leg ?? legs.length) - 1,
    }))
}

/** 這一段在地圖上的說明 */
export const rideLabel = (r: MetroRide) => (r.minutes ? `${r.line.name}・${r.minutes} 分` : r.line.name)
