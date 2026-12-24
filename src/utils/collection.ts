/**
 * 圖鑑（純函式）：從行程和實際紀錄算出收集到什麼。
 * 每一趟先整理成一份「這趟去了哪些地方」（TripFacts，存取在 services/collection），
 * 再把所有趟加起來算出類型、城市、都道府縣和成就。貼紙不另外存，永遠從紀錄算，改了紀錄就會跟著變。
 */
import type { Day, Event, Expense, TripBudget, Currency } from '../stores/types'
import type { DiaryEntry } from '../services/diary'
import type { PlaceKind } from '../data/placeKinds'
import { PLACE_KINDS } from '../data/placeKinds'
import { ACHIEVEMENTS, achievementOf, type AchievementId } from '../data/achievements'
import { distanceKm } from '../services/tripCheck'
import { minutesLate, ON_TIME, recorded, type ActualStop, type ActualStops } from './actual'
import { budgetStatus } from './budget'
import { nearestCity, type PassportEntry } from './passport'
import { kindOf, isPlaceKind } from './placeKind'
import { dayIsoDate, localIsoDate } from './today'

export const FACTS_VERSION = 1
/** 上限（firestore.rules 也有一樣的檢查） */
export const FACTS_LIMITS = { places: 600, moves: 120 }

/** 去過的一個地方 */
export interface PlaceFact { n: string; d: string; k?: PlaceKind; /** 麵店、咖啡或甜點 */ f?: 'noodle' | 'sweet'; la?: number; ln?: number }
/** 一天搭了幾段電車、飛了幾公里 */
export interface MoveFact { d: string; rail: number; fly: number }
export interface TripFacts {
    v: number
    title: string
    start: string
    end: string
    places: PlaceFact[]
    moves: MoveFact[]
    /** 這趟達成的成就 → 哪一天 */
    hits: Partial<Record<AchievementId, string>>
    updatedAt: string
}

export type AirportTable = Record<string, number[]>

export interface FactsInput {
    title: string
    startDate: string
    days: Day[]
    actual: ActualStops
    diaries: Pick<DiaryEntry, 'date' | 'uid' | 'text' | 'photos' | 'ratings'>[]
    myUid: string
    people: number
    budget?: TripBudget | null
    expenses: Expense[]
    base: string
    currencies: Record<string, Currency>
    airports: AirportTable
    /** 這本手札每一頁都貼了東西 */
    bookDone?: boolean
    now?: Date
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
const VISIT = new Set<Event['category'] | undefined>(['fun', 'food', 'shop'])
const NOODLE = /拉麵|ラーメン|ramen|烏龍|うどん|udon|蕎麥|そば|soba|麵(?!包|粉)|米線|米粉|河粉|冬粉|\bpho\b|라멘|국수|냉면|칼국수/i
const SWEET = /咖啡|珈琲|喫茶|cafe|café|coffee|星巴克|starbucks|甜點|甜品|蛋糕|鬆餅|泡芙|可麗露|可麗餅|甜甜圈|冰淇淋|霜淇淋|刨冰|聖代|パフェ|豆花|下午茶|抹茶|patisserie|dessert|bakery cafe|카페|빙수/i
const SAKURA = /賞櫻|夜櫻|櫻花(?!蝦)|お花見|桜まつり|sakura|cherry blossom|벚꽃/i
const r2 = (n: number) => Math.round(n * 100) / 100
const clip = (s: string, n: number) => { const c = Array.from((s || '').trim()); return c.length > n ? c.slice(0, n - 1).join('') + '…' : c.join('') }
/** 寫上貼紙的名字：括號裡的補充拿掉，「渡輪 → 唐戶市場」只留到的地方 */
const shortName = (s: string) => clip(s.replace(/[（(].*?[）)]/g, '').split(/→|➡️?|⇒/).pop()!.trim() || s, 40)

/** 飛行距離；機場代號查不到就算 0 */
export function flightKm(from: string | undefined, to: string | undefined, airports: AirportTable): number {
    const at = (c?: string) => { const p = airports[(c || '').trim().toUpperCase()]; return p ? { lat: p[0], lng: p[1] } : null }
    const a = at(from), b = at(to)
    return a && b ? Math.round(distanceKm(a, b) || 0) : 0
}

/** 這一趟到今天為止去了哪些地方；還沒出發、沒有日期都是 null */
export function buildTripFacts(o: FactsInput): TripFacts | null {
    const now = o.now || new Date(), today = localIsoDate(now)
    if (!ISO.test(o.startDate) || !o.days.length || o.startDate > today) return null
    const end = dayIsoDate(o.startDate, o.days.length - 1), ended = end < today
    const places: PlaceFact[] = [], moves: MoveFact[] = [], hits: TripFacts['hits'] = {}
    const hit = (id: AchievementId, d: string) => { if (!hits[id] || d < hits[id]!) hits[id] = d }
    hit('first', o.startDate)

    o.days.forEach((day, i) => {
        const d = dayIsoDate(o.startDate, i)
        if (d > today) return
        const over = d < today
        const recOf = (e: Event): ActualStop | null => { const r = e.id ? o.actual[e.id] : undefined; return recorded(r) ? r : null }
        // 按了「到了」馬上算；記了沒去的不算；沒記的等那天過完才算
        const went = (day.events || []).filter(e => { const r = recOf(e); return r ? r.s === 'visited' : over })
        const extra = Object.values(o.actual).filter(r => r.x && r.s === 'visited' && r.d === d)
        const add = (e: Pick<Event, 'title' | 'category'> & Partial<Event>) => {
            const k = kindOf(e as Event), n = shortName(e.title)
            if (!n || (!VISIT.has(e.category) && !k)) return
            const text = `${e.title} ${e.location || ''}`, f = e.category !== 'food' ? null : NOODLE.test(e.title) ? 'noodle' as const : SWEET.test(e.title) ? 'sweet' as const : null
            places.push({ n, d, ...(k ? { k } : {}), ...(f ? { f } : {}), ...(e.lat != null && e.lng != null ? { la: r2(e.lat), ln: r2(e.lng) } : {}) })
            if (SAKURA.test(text)) hit('sakura', d)
        }
        went.filter(e => e.category !== 'flight' && e.category !== 'transport').forEach(add)
        extra.forEach(r => add({ title: r.t, category: r.c || 'fun' }))

        let rail = 0, fly = 0, walk = 0
        went.flatMap(e => e.transports || []).forEach(t => {
            if (t.type === 'public' || t.type === 'express') rail += isBus(t) ? 0 : 1
            if (t.type === 'ferry') hit('ferry', d)
            if (t.type === 'walk') walk += t.duration || 0
            if (t.type === 'flight') { hit('fly', d); fly += flightKm(t.depAirport, t.arrAirport, o.airports) }
        })
        if (went.some(e => e.category === 'flight')) hit('fly', d)
        if (walk > 120) hit('walker', d)
        if (rail || fly) moves.push({ d, rail, fly })

        const visits = went.filter(e => VISIT.has(e.category)), n = visits.length + extra.length
        const timed = [...visits.map(recOf), ...extra].filter((r): r is ActualStop => !!r?.a)
        if (timed.some(r => r.a! >= '04:00' && r.a! < '07:00')) hit('early', d)
        if (timed.some(r => r.a! >= '22:00' || r.a! < '04:00')) hit('owl', d)
        if (timed.some(r => r.p && minutesLate(r.p, r.a!) >= 60)) hit('slow', d)
        if (over && visits.length >= 3 && visits.every(e => { const r = recOf(e); return r?.a && minutesLate(r.p || e.time, r.a) <= ON_TIME })) hit('ontime', d)
        if (n >= 8) hit('packed', d)
        if (over && i > 0 && i < o.days.length - 1 && n >= 1 && n <= 2) hit('lazy', d)
        if (visits.filter(e => e.category === 'food').length + extra.filter(r => r.c === 'food').length >= 5) hit('five', d)
        if (i > 0 && d.endsWith('-01-01')) hit('newyear', d)
    })

    const dates = o.days.map((_, i) => dayIsoDate(o.startDate, i)), inTrip = o.diaries.filter(e => dates.includes(e.date))
    const wrote = new Set(inTrip.filter(e => e.uid === o.myUid && (e.text?.trim() || e.photos?.length || Object.keys(e.ratings || {}).length)).map(e => e.date))
    if (dates.every(d => wrote.has(d))) hit('diary', end)
    if (inTrip.reduce((s, e) => s + (e.photos?.length || 0), 0) >= 30) hit('photos', [today, end].sort()[0])
    if (o.bookDone) hit('book', [today, end].sort()[0])
    if (ended) {
        const total = budgetStatus(o.budget, o.expenses, o.base, o.currencies).total
        if (total && total.spent > 0 && !total.over) hit('budget', end)
        if (o.people > 1) hit('together', end)
    }
    return {
        v: FACTS_VERSION, title: clip(o.title || '我的旅程', 60), start: o.startDate, end,
        places: places.slice(0, FACTS_LIMITS.places), moves: moves.slice(0, FACTS_LIMITS.moves), hits, updatedAt: now.toISOString(),
    }
}

/** 大眾運輸也包含巴士，巴士不算電車 */
const isBus = (t: { company?: string; line?: string; note?: string }) => /巴士|公車|公交|客運|バス|\bbus\b|버스/i.test(`${t.company || ''} ${t.line || ''}`)

/** 內容有沒有變（不看更新時間） */
export const factsKey = (f: TripFacts) => { const { updatedAt: _u, ...rest } = f; return JSON.stringify([rest.v, rest.title, rest.start, rest.end, rest.places.map(p => [p.n, p.d, p.k, p.f, p.la, p.ln]), rest.moves.map(m => [m.d, m.rail, m.fly]), Object.entries(rest.hits).sort()]) }

/** 只有旅行護照、沒有詳細紀錄的舊行程：至少城市和都道府縣算得到 */
export function factsFromPassport(e: PassportEntry): TripFacts {
    return {
        v: FACTS_VERSION, title: e.title, start: e.start, end: e.end,
        places: (e.path || []).map(p => ({ n: '', d: e.start, la: p.lat, ln: p.lng })),
        moves: [], hits: e.start ? { first: e.start } : {}, updatedAt: '',
    }
}

// ---- 全部加起來 ----
/** 貼紙代號：kind:shrine、city:jp:福岡、ach:first */
export interface Sticker { id: string; type: 'kind' | 'city' | 'ach'; /** 寫在貼紙上的字 */ name: string; /** 第一次拿到的日期 */ date: string; tripId: string; tripTitle: string }
export interface CollectedPlace { name: string; date: string; tripId: string; tripTitle: string }
export interface KindCard { id: PlaceKind; name: string; places: CollectedPlace[]; sticker: Sticker | null }
export interface CityCard { id: string; name: string; country: string; places: CollectedPlace[]; days: number; sticker: Sticker }
export interface AchCard { id: AchievementId; name: string; cond: string; note?: string; sticker: Sticker | null; have?: number; goal?: number; unit?: string }
export interface Collection {
    kinds: KindCard[]
    cities: CityCard[]
    achievements: AchCard[]
    countries: string[]
    /** 有座標的地方（畫日本地圖用） */
    points: { lat: number; lng: number; date: string }[]
    /** 拿到的全部貼紙，新的在前面 */
    stickers: Sticker[]
}

const seasonOf = (iso: string) => Math.floor((Number(iso.slice(5, 7)) % 12) / 3)
const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, '')

export function buildCollection(all: Record<string, TripFacts>, extra: { stamps?: string[]; today?: string } = {}): Collection {
    const today = extra.today || localIsoDate(new Date())
    const trips = Object.entries(all).filter(([, f]) => f.start && f.start <= today).sort((a, b) => a[1].start.localeCompare(b[1].start) || a[0].localeCompare(b[0]))
    const at = (id: string, f: TripFacts, date: string) => ({ date, tripId: id, tripTitle: f.title })
    // 照日期排，第一個就是第一次去的
    const visits = trips.flatMap(([id, f]) => f.places.map(p => ({ p, where: at(id, f, p.d || f.start) }))).sort((a, b) => a.where.date.localeCompare(b.where.date))

    /** 同一個地方去兩次只算一個 */
    const unique = (list: typeof visits): CollectedPlace[] => {
        const seen = new Set<string>()
        return list.filter(v => { const k = nameKey(v.p.n); return !!k && !seen.has(k) && !!seen.add(k) }).map(v => ({ name: v.p.n, ...v.where }))
    }
    const kinds: KindCard[] = PLACE_KINDS.map(k => {
        const places = unique(visits.filter(v => isPlaceKind(v.p.k) && v.p.k === k.id)), first = places[0]
        return { id: k.id, name: k.name, places, sticker: first ? { ...first, id: `kind:${k.id}`, type: 'kind', name: first.name } : null }
    })

    const byCity = new Map<string, { name: string; country: string; list: typeof visits }>(), points: Collection['points'] = []
    for (const v of visits) {
        if (v.p.la == null || v.p.ln == null) continue
        const pt = { lat: v.p.la, lng: v.p.ln }
        points.push({ ...pt, date: v.where.date })
        const c = nearestCity(pt)
        if (!c) continue
        const key = `city:${c.country}:${c.name}`, g = byCity.get(key) || { ...c, list: [] }
        g.list.push(v)
        byCity.set(key, g)
    }
    const cities: CityCard[] = [...byCity].map(([id, g]) => ({
        id, name: g.name, country: g.country, places: unique(g.list), days: new Set(g.list.map(v => v.where.date)).size,
        sticker: { ...g.list[0].where, id, type: 'city', name: g.name },
    }))

    /** 累計型的成就：第幾個達標，就是那天 */
    type Mark = ReturnType<typeof at>
    const reach = (marks: { n: number; where: Mark }[], goal: number): { have: number; where: Mark | null } => {
        let have = 0, where: Mark | null = null
        for (const m of marks) { have += m.n; if (!where && have >= goal) where = m.where }
        return { have, where }
    }
    const moves = trips.flatMap(([id, f]) => f.moves.map(m => ({ m, where: at(id, f, m.d) }))).sort((a, b) => a.where.date.localeCompare(b.where.date))
    const food = (f: PlaceFact['f']) => unique(visits.filter(v => v.p.f === f)).map(p => ({ n: 1, where: { date: p.date, tripId: p.tripId, tripTitle: p.tripTitle } }))
    const seasons = new Set<number>()
    const seasonMarks = trips.flatMap(([id, f]) => [f.start, f.end].filter(d => d && d <= today).map(d => ({ d, where: at(id, f, d) }))).sort((a, b) => a.d.localeCompare(b.d))
        .filter(m => !seasons.has(seasonOf(m.d)) && !!seasons.add(seasonOf(m.d))).map(m => ({ n: 1, where: m.where }))
    const counted: Partial<Record<AchievementId, { n: number; where: Mark }[]>> = {
        rail: moves.map(m => ({ n: m.m.rail, where: m.where })),
        globe: moves.map(m => ({ n: m.m.fly, where: m.where })),
        noodle: food('noodle'), sweet: food('sweet'), seasons: seasonMarks,
        stamps: [...(extra.stamps || [])].sort().map(d => ({ n: 1, where: { date: d.slice(0, 10), tripId: '', tripTitle: '' } })),
    }
    const achievements: AchCard[] = ACHIEVEMENTS.map(a => {
        const base = { id: a.id, name: a.name, cond: a.cond, ...(a.note ? { note: a.note } : {}) }
        const sticker = (w: Mark | null): Sticker | null => (w ? { ...w, id: `ach:${a.id}`, type: 'ach', name: a.name } : null)
        if (a.goal) {
            const r = reach(counted[a.id] || [], a.goal)
            return { ...base, goal: a.goal, unit: a.unit, have: r.have, sticker: sticker(r.where) }
        }
        const first = trips.flatMap(([id, f]) => (f.hits[a.id] ? [at(id, f, f.hits[a.id]!)] : [])).sort((x, y) => x.date.localeCompare(y.date))[0]
        return { ...base, sticker: sticker(first || null) }
    })

    const stickers = [...kinds.flatMap(k => k.sticker || []), ...cities.map(c => c.sticker), ...achievements.flatMap(a => a.sticker || [])]
        .sort((a, b) => b.date.localeCompare(a.date))
    return { kinds, cities, achievements, countries: [...new Set(cities.map(c => c.country))], points, stickers }
}

/** 快拿到的成就：做到一半以上、還沒拿到的，最接近的排前面 */
export const almost = (c: Collection) => c.achievements.filter(a => !a.sticker && a.goal && (a.have || 0) >= a.goal / 2).sort((a, b) => b.have! / b.goal! - a.have! / a.goal!)

/** 貼紙屬於哪一種，和給人看的名稱 */
export function stickerLabel(id: string, name = ''): string {
    const [type, a, b] = id.split(':')
    if (type === 'kind') return PLACE_KINDS.find(k => k.id === a)?.name || name
    return type === 'city' ? b || name : achievementOf(a)?.name || name
}

// ---- 日本的都道府縣 ----
export interface Prefecture { c: number; n: string; /** 每一塊是攤平的 [經度, 緯度, …] */ p: number[][] }

function inside(ring: number[], x: number, y: number): boolean {
    let hit = false
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const yi = ring[i + 1], yj = ring[j + 1]
        if (yi > y !== yj > y && x < ((ring[j] - ring[i]) * (y - yi)) / (yj - yi) + ring[i]) hit = !hit
    }
    return hit
}
/** 地圖簡化過，海邊的點可能落在海上：找最近的一塊，太遠就不算 */
export function prefectureOf(lat: number, lng: number, map: Prefecture[]): number | null {
    if (lat < 23 || lat > 46 || lng < 122 || lng > 147) return null
    const k = Math.cos(lat * Math.PI / 180)
    let best = { c: 0, d: Infinity }
    for (const f of map) for (const r of f.p) {
        if (inside(r, lng, lat)) return f.c
        for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
            const ax = (r[j] - lng) * k, ay = r[j + 1] - lat, bx = (r[i] - lng) * k - ax, by = r[i + 1] - lat - ay
            const t = Math.max(0, Math.min(1, -(ax * bx + ay * by) / (bx * bx + by * by || 1))), d = Math.hypot(ax + bx * t, ay + by * t)
            if (d < best.d) best = { c: f.c, d }
        }
    }
    return best.d < .15 ? best.c : null
}
