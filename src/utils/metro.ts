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
/** 兩點都在路網範圍附近的城市（機場、郊區的站可能在範圍外一點） */
export const metroCityOf = (a: Pt, b: Pt): MetroCity | null =>
    METRO_CITIES.find(({ box: [s, w, n, e] }) => [a, b].every(p => inBox([s - 0.02, w - 0.02, n + 0.02, e + 0.02], p))) ?? null

/** 日文漢字和繁體、全形半形、大小寫當成一樣；「丸ノ内、丸の内、丸之內」也一樣 */
const VARIANTS = new Map('薬藥 呉吳 県縣 庁廳 号號 鉄鐵 桜櫻 沢澤 駅站 渋澀 浜濱 横橫 広廣 蔵藏 斎齋 楽樂 営營 内內 戸戶 浅淺 豊豐 条條 国國 辺邊 関關 栄榮 臺台 会會 円圓 黒黑 両兩 麹麴 芸藝 宝寶 学學 団團 売賣 塩鹽 霊靈 亀龜 歩步 竜龍 穂穗 温溫 稲稻 万萬 満滿 瀬瀨 恵惠 児兒 歳歲 緑綠 环環 伝傳 剣劍 桟棧 粋粹 図圖 実實 経經 来來 鴬鶯 観觀 総總 縄繩 駄馱 ノ之 の之 ヶ個 ケ個'.split(' ').map(p => [p[0], p[1]]))
const norm = (s: string) => [...s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')].map(c => VARIANTS.get(c) ?? c).join('')

/** 這段交通搭的是哪條線；沒寫、對不到、或一格寫了好幾條時回傳 null */
export function lineOf(t: Transport, lines: MetroLine[]): MetroLine | null {
    if ((t.type !== 'public' && t.type !== 'express') || !t.line) return null
    const text = norm(t.line)
    const hits = lines.filter(l => [l.name, ...l.aliases].some(n => text.includes(norm(n))))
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

/**
 * 從 a 到 b 的交通裡，搭捷運的每一段。
 * 中間還搭了別的車（公車、JR）就不畫：不知道在哪裡換車，畫了會誤導。最多算一次轉乘。
 */
export function findRides(transports: Transport[] | undefined, a: Pt, b: Pt, lines: MetroLine[]): MetroRide[] {
    const legs = (transports || []).filter(t => t.type !== 'walk')
    if (!legs.length || legs.length > 2) return []
    const on = legs.map(t => lineOf(t, lines))
    if (on.some(l => !l)) return []
    const written = legs.map((t, i) => writtenStops(t, on[i]!))

    const stops = legs.map((_, i) => written[i] ?? [i === 0 ? nearest(on[i]!, a) : null, i === legs.length - 1 ? nearest(on[i]!, b) : null] as (MetroStation | null)[])
    if (legs.length === 2 && (!stops[0][1] || !stops[1][0])) {
        const [start, end] = [stops[0][0], stops[1][1]]
        if (!start || !end || on[0] === on[1]) return []
        let best = Infinity
        for (const x of stops[0][1] ? [stops[0][1]] : on[0]!.stations) {
            for (const y of stops[1][0] ? [stops[1][0]] : on[1]!.stations) {
                const walk = km(x.at, y.at)
                if (walk > TRANSFER_KM) continue
                // 走路轉乘比坐車累，多算幾倍
                const cost = km(start.at, x.at) + walk * 4 + km(y.at, end.at)
                if (cost < best) { best = cost; stops[0] = [start, x]; stops[1] = [y, end] }
            }
        }
        if (best === Infinity) return []
    }
    if (stops.some(([from, to]) => !from || !to || from === to)) return []
    const rides = stops.map(([from, to], i) => ({
        line: on[i]!, from: from!, to: to!, path: ridePath(on[i]!, from!.at, to!.at), minutes: minutesOf(legs[i]), guessed: !written[i],
    }))
    return rides.every(r => r.path.length > 1) ? rides : []
}

/** 這一段在地圖上的說明 */
export const rideLabel = (r: MetroRide) => (r.minutes ? `${r.line.name}・${r.minutes} 分` : r.line.name)
