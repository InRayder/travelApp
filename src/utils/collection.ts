/**
 * 圖鑑（純函式）：從行程和實際紀錄算出收集到什麼。
 * 每一趟先整理成一份「這趟去了哪些地方」（TripFacts，存取在 services/collection），
 * 再把所有趟加起來算出類型、城市、都道府縣和成就。貼紙不另外存，永遠從紀錄算，改了紀錄就會跟著變。
 */
import type { Day, Event, Expense, TripBudget, Currency } from '../stores/types'
import type { DiaryEntry } from '../services/diary'
import type { FoodKind } from '../data/foodKinds'
import type { PlaceKind } from '../data/placeKinds'
import { FOOD_KINDS } from '../data/foodKinds'
import { PLACE_KINDS } from '../data/placeKinds'
import { ACHIEVEMENTS, SECRET_ACHIEVEMENTS, achievementOf, type AchievementId } from '../data/achievements'
import { distanceKm } from '../services/tripCheck'
import { minutesLate, ON_TIME, recorded, type ActualStop, type ActualStops } from './actual'
import { budgetStatus } from './budget'
import { nearestCity, type PassportEntry } from './passport'
import { stickerLevel } from './badge'
import { foodOf } from './foodKind'
import { kindOf } from './placeKind'
import type { SecretDay } from './secret'
import { isSolo, secretFacts, secretKey, type AwardInput, type FilmFact, type LongFact, type SecretFacts, type SoloFact, type TallyFact, type TicketFact } from './secretAward'
import { dayIsoDate, localIsoDate } from './today'

export const FACTS_VERSION = 2
/** 上限（firestore.rules 也有一樣的檢查） */
export const FACTS_LIMITS = { places: 600, moves: 120 }

/** 去過的一個地方 */
export interface PlaceFact { n: string; d: string; k?: PlaceKind; /** 美食類型 */ f?: FoodKind; la?: number; ln?: number }
/** 一天搭了幾段電車、飛了幾公里 */
export interface MoveFact { d: string; rail: number; fly: number }
/** 這趟和誰去；none 是不想說 */
export type Companion = 'solo' | 'couple' | 'family' | 'friends' | 'none'
export interface TripFacts {
    v: number
    title: string
    start: string
    end: string
    places: PlaceFact[]
    moves: MoveFact[]
    /** 這趟達成的成就 → 哪一天 */
    hits: Partial<Record<AchievementId, string>>
    /** 使用者在圖鑑選的，重算時要留著 */
    with?: Companion
    /** 祕密行動：海報、票根、每天的數字。沒玩就沒有 */
    sec?: SecretFacts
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
    /** 祕密行動：me 是我，共用一支手機是 null */
    secret?: { days: SecretDay[]; me: string | null; city: string; longs?: LongFact[]; solo?: AwardInput['solo'] }
    now?: Date
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
const VISIT = new Set<Event['category'] | undefined>(['fun', 'food', 'shop'])
/** 這一站算不算去了一個地方（拿得到城市貼紙的那種） */
export const countsAsPlace = (e: Event) => e.category !== 'flight' && e.category !== 'transport' && !!shortName(e.title) && (VISIT.has(e.category) || !!kindOf(e))
const SAKURA = /賞櫻|夜櫻|櫻花(?!蝦)|お花見|桜まつり|sakura|cherry blossom|벚꽃/i
/** 看站名就知道的季節和節日 */
const EVENTS: [AchievementId, RegExp][] = [
    ['maple', /賞楓|(?:楓葉|紅葉|もみじ)(?!饅頭|まんじゅう|鼠)|단풍|autumn (?:leaves|foliage)/i],
    ['snow', /賞雪|滑雪|玩雪|雪景|雪祭|雪まつり|雪場|樹冰|樹氷|スキー|\bski(?:ing)?\b|snow(?:board| festival)|스키|눈꽃/i],
    ['firework', /煙火|烟火|花火(?!鍋|丼)|firework|불꽃/i],
    ['festival', /祭典|[^\s]祭(?![拜壇祀司祖品器])|祭り|まつり|燈會|嘉年華|matsuri|festival(?! ?(?:city|walk))|축제/i],
]
const r2 = (n: number) => Math.round(n * 100) / 100
const clip = (s: string, n: number) => { const c = Array.from((s || '').trim()); return c.length > n ? c.slice(0, n - 1).join('') + '…' : c.join('') }
/** 寫上貼紙的名字：括號裡的補充拿掉，「渡輪 → 唐戶市場」只留到的地方，「晚餐：牛腸鍋」只留吃的 */
export const shortName = (s: string) => clip(s.replace(/[（(].*?[）)]/g, '').replace(/^\s*(?:早餐|早午餐|午餐|晚餐|宵夜|下午茶)\s*[:：]\s*/, '').split(/→|➡️?|⇒/).pop()!.trim() || s, 40)

/** 飛行距離；機場代號查不到就算 0 */
export function flightKm(from: string | undefined, to: string | undefined, airports: AirportTable): number {
    const at = (c?: string) => { const p = airports[(c || '').trim().toUpperCase()]; return p ? { lat: p[0], lng: p[1] } : null }
    const a = at(from), b = at(to)
    return a && b ? Math.round(distanceKm(a, b) || 0) : 0
}

/** 海報上的拍攝地點：有按「到了」的就用那些，都沒按就用排好的（記了沒去的不算） */
export function stopNames(o: Pick<FactsInput, 'days' | 'startDate' | 'actual'>, dates: string[]): string[] {
    return dates.flatMap(d => {
        const list = (o.days.find((_, i) => dayIsoDate(o.startDate, i) === d)?.events || []).filter(e => VISIT.has(e.category)).sort((a, b) => a.time.localeCompare(b.time))
        const stateOf = (e: Event) => { const r = e.id ? o.actual[e.id] : undefined; return recorded(r) ? r!.s : '' }
        const been = list.filter(e => stateOf(e) === 'visited')
        return [...(been.length ? been : list.filter(e => !stateOf(e))).map(e => e.title), ...Object.values(o.actual).filter(r => r.x && r.s === 'visited' && r.d === d).map(r => r.t)]
    }).map(shortName).filter(Boolean)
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
            const f = foodOf(e)
            places.push({ n, d, ...(k ? { k } : {}), ...(f ? { f } : {}), ...(e.lat != null && e.lng != null ? { la: r2(e.lat), ln: r2(e.lng) } : {}) })
            if (SAKURA.test(`${e.title} ${e.location || ''}`)) hit('sakura', d)
            for (const [id, re] of EVENTS) if (re.test(e.title)) hit(id, d)
        }
        went.filter(e => e.category !== 'flight' && e.category !== 'transport').forEach(add)
        extra.forEach(r => add({ title: r.t, category: r.c || 'fun', lat: r.la, lng: r.ln }))

        let rail = 0, fly = 0, walk = 0
        went.flatMap(e => e.transports || []).forEach(t => {
            if (t.type === 'public' || t.type === 'express') rail += isBus(t) ? 0 : 1
            if (t.type === 'ferry') hit('ferry', d)
            if (t.type === 'drive') hit('drive', d)
            if (t.type === 'walk') walk += t.duration || 0
            if (t.type === 'flight') { hit('fly', d); fly += flightKm(t.depAirport, t.arrAirport, o.airports) }
        })
        if (went.some(e => e.category === 'flight')) hit('fly', d)
        if (went.some(e => /自駕|租車/.test(e.title))) hit('drive', d)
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
        if (/-12-2[45]$/.test(d)) hit('xmas', d)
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
        if (o.days.length >= 10) hit('long', end)
    }
    const played = o.secret && secretFacts({ ...o.secret, stops: dates => stopNames(o, dates) })
    if (played) Object.assign(hits, played.hits)
    return {
        v: FACTS_VERSION, title: clip(o.title || '我的旅程', 60), start: o.startDate, end,
        places: places.slice(0, FACTS_LIMITS.places), moves: moves.slice(0, FACTS_LIMITS.moves), hits, ...(played ? { sec: played.sec } : {}), updatedAt: now.toISOString(),
    }
}

/** 大眾運輸也包含巴士，巴士不算電車 */
const isBus = (t: { company?: string; line?: string; note?: string }) => /巴士|公車|公交|客運|バス|\bbus\b|버스/i.test(`${t.company || ''} ${t.line || ''}`)

/** 內容有沒有變（不看更新時間） */
export const factsKey = (f: TripFacts) => { const { updatedAt: _u, ...rest } = f; return JSON.stringify([rest.v, rest.title, rest.start, rest.end, rest.with || '', rest.places.map(p => [p.n, p.d, p.k, p.f, p.la, p.ln]), rest.moves.map(m => [m.d, m.rail, m.fly]), Object.entries(rest.hits).sort(), secretKey(rest.sec)]) }

/** 只有旅行護照、沒有詳細紀錄的舊行程：至少城市和都道府縣算得到 */
export function factsFromPassport(e: PassportEntry): TripFacts {
    return {
        v: FACTS_VERSION, title: e.title, start: e.start, end: e.end,
        places: (e.path || []).map(p => ({ n: '', d: e.start, la: p.lat, ln: p.lng })),
        moves: [], hits: e.start ? { first: e.start } : {}, updatedAt: '',
    }
}

// ---- 全部加起來 ----
/** 貼紙代號：kind:shrine、food:ramen、city:jp:福岡、region:jp:靜岡縣、ach:first */
export interface Sticker {
    id: string
    /** 同一種類型每個地方各一張，用這個分辨 */
    key: string
    type: 'kind' | 'food' | 'city' | 'region' | 'ach'
    /** 寫在貼紙上的字 */
    name: string
    /** 第一次拿到的日期 */
    date: string
    /** 外框等級 1～4 */
    lv: number
    tripId: string
    tripTitle: string
}
export interface CollectedPlace { name: string; date: string; tripId: string; tripTitle: string }
/** 地點類型和美食類型：每個去過的地方一張貼紙，sticker 是擺在外面那張 */
export interface TypeCard { id: string; name: string; all: Sticker[]; sticker: Sticker | null }
/** 城市，或城市名單以外的縣市 */
export interface CityCard { id: string; name: string; country: string; places: CollectedPlace[]; days: number; sticker: Sticker }
/** times：達成幾次 */
export interface AchCard { id: AchievementId; name: string; cond: string; note?: string; sticker: Sticker | null; times: number; have?: number; goal?: number; unit?: string }
export type FilmCard = FilmFact & { tripId: string; tripTitle: string }
export type TicketCard = TicketFact & { tripId: string; tripTitle: string }
export type LongCard = LongFact & { tripId: string; tripTitle: string }
export type SoloCard = SoloFact & { tripId: string; tripTitle: string }
export interface MapPoint { lat: number; lng: number; date: string; /** 地方的名字，只有護照足跡的舊行程是空的 */ name: string; tripId: string; tripTitle: string }
export interface Collection {
    kinds: TypeCard[]
    foods: TypeCard[]
    cities: CityCard[]
    /** 去了城市名單以外的地方，拿到的縣市貼紙（台灣、日本、韓國）；不算在城市的數量裡 */
    regions: CityCard[]
    achievements: AchCard[]
    countries: string[]
    /** 有座標的地方（畫地圖用） */
    points: MapPoint[]
    /** 劇本殺的海報、偵探任務的票根，新的在前面 */
    films: FilmCard[]
    tickets: TicketCard[]
    longs: LongCard[]
    /** 「昨天的旅人」的郵票和海報 */
    solos: SoloCard[]
    /** 玩過祕密行動；沒玩過的話，成就裡沒有祕密行動的 */
    secret: boolean
    /** 拿到的全部貼紙，新的在前面 */
    stickers: Sticker[]
    /** 擺在外面的：每一種一張 */
    shown: Sticker[]
}
/** 每一種要擺哪一張：貼紙代號 → 地方（nameKey） */
export type Picks = Record<string, string>

const seasonOf = (iso: string) => Math.floor((Number(iso.slice(5, 7)) % 12) / 3)
export const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 判斷縣市要用的資料，比較大，用到才載入 */
export interface RegionData { maps: Record<string, Region[]>; airports: AirportTable }
const AIRPORT = /機場|空港|airport|공항/i
/** 城市名單以外的地方算哪個縣市；機場不算，不然每次出國都會拿到桃園市 */
function regionAt(p: PlaceFact, { maps, airports }: RegionData): { name: string; country: string } | null {
    const pt = { lat: p.la!, lng: p.ln! }
    // 舊護照的足跡沒有名字，看是不是就在機場旁邊
    if (p.n ? AIRPORT.test(p.n) : Object.values(airports).some(([lat, lng]) => Math.abs(lat - pt.lat) < .1 && (distanceKm(pt, { lat, lng }) ?? 9) < 3)) return null
    for (const [country, map] of Object.entries(maps)) {
        const c = regionOf(pt.lat, pt.lng, map)
        if (c) return { name: map.find(r => r.c === c)!.n, country }
    }
    return null
}
/** 有沒有城市名單以外的地方：有才需要載入縣市的資料 */
export const needsRegions = (all: Record<string, TripFacts>) => Object.values(all).some(f => f.places.some(p => p.la != null && p.ln != null && p.la > 21 && p.la < 46 && p.ln > 117 && p.ln < 147 && !nearestCity({ lat: p.la, lng: p.ln })))

export function buildCollection(all: Record<string, TripFacts>, extra: { stamps?: string[]; today?: string; picks?: Picks; /** 還沒載入就先不算縣市貼紙 */ regions?: RegionData | null; /** 這趟有開祕密行動 */ secret?: boolean } = {}): Collection {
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
    const typeCards = (type: 'kind' | 'food', list: readonly { id: string; name: string }[], of: (p: PlaceFact) => string | undefined): TypeCard[] => {
        const by = new Map<string, typeof visits>()
        for (const v of visits) { const k = of(v.p); if (k) by.set(k, [...(by.get(k) || []), v]) }
        return list.map(k => {
            const id = `${type}:${k.id}`, places = unique(by.get(k.id) || []), lv = stickerLevel(places.length)
            const all = places.map((p): Sticker => ({ ...p, id, key: `${id}|${nameKey(p.name)}`, type, lv }))
            return { id, name: k.name, all, sticker: all.find(x => x.key === `${id}|${extra.picks?.[id]}`) || all[0] || null }
        })
    }
    const kinds = typeCards('kind', PLACE_KINDS, p => p.k), foods = typeCards('food', FOOD_KINDS, p => p.f)

    type Groups = Map<string, { name: string; country: string; list: typeof visits }>
    const byCity: Groups = new Map(), byRegion: Groups = new Map(), points: Collection['points'] = []
    for (const v of visits) {
        if (v.p.la == null || v.p.ln == null) continue
        const pt = { lat: v.p.la, lng: v.p.ln }
        points.push({ ...pt, name: v.p.n, ...v.where })
        const city = nearestCity(pt), c = city || (extra.regions && regionAt(v.p, extra.regions))
        if (!c) continue
        const by = city ? byCity : byRegion, key = `${city ? 'city' : 'region'}:${c.country}:${c.name}`, g = by.get(key) || { ...c, list: [] }
        g.list.push(v)
        by.set(key, g)
    }
    const cityCards = (type: 'city' | 'region', by: Groups) => [...by].map(([id, g]): CityCard => {
        const days = new Set(g.list.map(v => v.where.date)).size
        return { id, name: g.name, country: g.country, places: unique(g.list), days, sticker: { ...g.list[0].where, id, key: id, type, name: g.name, lv: stickerLevel(days) } }
    })
    const cities = cityCards('city', byCity), regions = cityCards('region', byRegion)

    /** 累計型的成就：第幾個達標，就是那天 */
    type Mark = ReturnType<typeof at>
    const reach = (marks: { n: number; where: Mark }[], goal: number): { have: number; where: Mark | null } => {
        let have = 0, where: Mark | null = null
        for (const m of marks) { have += m.n; if (!where && have >= goal) where = m.where }
        return { have, where }
    }
    const moves = trips.flatMap(([id, f]) => f.moves.map(m => ({ m, where: at(id, f, m.d) }))).sort((a, b) => a.where.date.localeCompare(b.where.date))
    const eaten = (...ids: FoodKind[]) => unique(visits.filter(v => v.p.f && ids.includes(v.p.f))).map(p => ({ n: 1, where: { date: p.date, tripId: p.tripId, tripTitle: p.tripTitle } }))
    // 四季：集滿一輪算 4，第二輪要再各去一次（同一年的同一季只算一次）
    const seasons = [0, 0, 0, 0], known = new Set<string>()
    let round = 0
    const seasonMarks = trips.flatMap(([id, f]) => [f.start, f.end].filter(d => d && d <= today).map(d => ({ d, where: at(id, f, d) }))).sort((a, b) => a.d.localeCompare(b.d)).map(m => {
        const q = seasonOf(m.d), key = `${Number(m.d.slice(0, 4)) + (m.d.slice(5, 7) === '12' ? 1 : 0)}-${q}`
        if (!known.has(key)) { known.add(key); seasons[q]++ }
        const full = Math.min(...seasons), now = full * 4 + seasons.filter(c => c > full).length, n = now - round
        round = now
        return { n, where: m.where }
    })
    const ended = trips.filter(([, f]) => f.end < today)
    // 祕密行動
    const inTrips = <T extends { d: string }>(of: (s: SecretFacts) => T[] | undefined) => trips.flatMap(([id, f]) => (f.sec && of(f.sec) || []).map(x => ({ ...x, tripId: id, tripTitle: f.title }))).sort((a, b) => b.d.localeCompare(a.d))
    const films = inTrips<FilmFact>(s => s.films), tickets = inTrips<TicketFact>(s => s.tickets), tallies = inTrips<TallyFact>(s => s.days).reverse(), longs = inTrips<LongFact>(s => s.longs?.filter(l => !isSolo(l)) as LongFact[]), solos = inTrips<SoloFact>(s => s.longs?.filter(isSolo))
    const mark = (x: { d: string; tripId: string; tripTitle: string }) => ({ date: x.d, tripId: x.tripId, tripTitle: x.tripTitle })
    const tally = (of: (x: TallyFact) => number) => tallies.map(x => ({ n: of(x), where: mark(x) }))
    /** 每一種只算第一次 */
    const firsts = <T extends { d: string; tripId: string; tripTitle: string }>(l: T[], of: (x: T) => string | number) => [...l].reverse().filter((x, i, a) => a.findIndex(y => of(y) === of(x)) === i).map(x => ({ n: 1, where: mark(x) }))
    const counted: Partial<Record<AchievementId, { n: number; where: Mark }[]>> = {
        rail: moves.map(m => ({ n: m.m.rail, where: m.where })),
        globe: moves.map(m => ({ n: m.m.fly, where: m.where })),
        noodle: eaten('ramen', 'noodle'), sweet: eaten('cafe', 'sweet'), seasons: seasonMarks,
        crew: ended.filter(([, f]) => f.hits.together).map(([id, f]) => ({ n: 1, where: at(id, f, f.end) })),
        gamer: tally(x => x.game), daystar: tally(x => x.star), eye: tally(x => x.eye), agent: tally(x => x.job),
        sleuth: firsts(tickets.filter(t => t.ok), t => t.k), cinema: firsts(films, f => f.s),
        stamps: [...(extra.stamps || [])].sort().map(d => ({ n: 1, where: { date: d.slice(0, 10), tripId: '', tripTitle: '' } })),
    }
    const secret = !!extra.secret || tallies.length > 0 || longs.length > 0 || solos.length > 0
    const achievements: AchCard[] = ACHIEVEMENTS.filter(a => secret || !SECRET_ACHIEVEMENTS.has(a.id)).map(a => {
        const base = { id: a.id, name: a.name, cond: a.cond, ...(a.note ? { note: a.note } : {}) }
        const card = (w: Mark | null, times: number) => ({ times, sticker: w ? { ...w, id: `ach:${a.id}`, key: `ach:${a.id}`, type: 'ach' as const, name: a.name, lv: stickerLevel(times) } : null })
        if (a.goal) {
            const r = reach(counted[a.id] || [], a.goal)
            return { ...base, goal: a.goal, unit: a.unit, have: r.have, ...card(r.where, Math.floor(r.have / a.goal)) }
        }
        const done = COMPANIONS.has(a.id) ? ended.filter(([, f]) => f.with === a.id).map(([id, f]) => at(id, f, f.end)) : trips.flatMap(([id, f]) => (f.hits[a.id] ? [at(id, f, f.hits[a.id]!)] : []))
        done.sort((x, y) => x.date.localeCompare(y.date))
        return { ...base, ...card(done[0] || null, done.length) }
    })

    const newest = (l: Sticker[]) => l.sort((a, b) => b.date.localeCompare(a.date))
    const rest = [...[...cities, ...regions].map(c => c.sticker), ...achievements.flatMap(a => a.sticker || [])], types = [...kinds, ...foods]
    return {
        kinds, foods, cities, regions, achievements, countries: [...new Set([...cities, ...regions].map(c => c.country))], points, films, tickets, longs, solos, secret,
        stickers: newest([...types.flatMap(t => t.all), ...rest]), shown: newest([...types.flatMap(t => t.sticker || []), ...rest]),
    }
}
const COMPANIONS = new Set<string>(['solo', 'couple', 'family', 'friends'] satisfies Companion[])

/** 快拿到的成就：做到一半以上、還沒拿到的，最接近的排前面 */
export const almost = (c: Collection) => c.achievements.filter(a => !a.sticker && a.goal && (a.have || 0) >= a.goal / 2).sort((a, b) => b.have! / b.goal! - a.have! / a.goal!)

/** 貼紙屬於哪一種，和給人看的名稱 */
export function stickerLabel(id: string, name = ''): string {
    const [type, a, b] = id.split(':')
    if (type === 'kind') return PLACE_KINDS.find(k => k.id === a)?.name || name
    if (type === 'food') return FOOD_KINDS.find(k => k.id === a)?.name || name
    return type === 'city' || type === 'region' ? b || name : achievementOf(a)?.name || name
}

// ---- 台灣、日本、韓國的縣市 ----
export interface Region { c: number; n: string; /** 每一塊是攤平的 [經度, 緯度, …] */ p: number[][] }

function inside(ring: number[], x: number, y: number): boolean {
    let hit = false
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const yi = ring[i + 1], yj = ring[j + 1]
        if (yi > y !== yj > y && x < ((ring[j] - ring[i]) * (y - yi)) / (yj - yi) + ring[i]) hit = !hit
    }
    return hit
}
/** 去過一個縣市的一趟 */
export interface RegionTrip { id: string; title: string; date: string; /** 在這個縣市去了哪些地方，照日期排 */ places: string[] }
/** 每個縣市去過哪幾趟，新的在前面 */
export function tripsByRegion(points: MapPoint[], map: Region[]): Map<number, RegionTrip[]> {
    const out = new Map<number, RegionTrip[]>()
    for (const p of points) {
        const c = regionOf(p.lat, p.lng, map)
        if (!c) continue
        const list = out.get(c) || []
        let t = list.find(x => x.id === p.tripId)
        if (!t) { t = { id: p.tripId, title: p.tripTitle, date: p.date, places: [] }; list.push(t) }
        if (p.date < t.date) t.date = p.date
        if (p.name && !t.places.includes(p.name)) t.places.push(p.name)
        out.set(c, list)
    }
    out.forEach(l => l.sort((a, b) => b.date.localeCompare(a.date)))
    return out
}
/** 市常常整個被縣包住（台北市在新北市裡）：大的先畫，小的才不會被蓋掉 */
export function drawOrder(map: Region[]): Region[] {
    const area = (r: Region) => Math.max(...r.p.map(ring => { let s = 0; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) s += ring[j] * ring[i + 1] - ring[i] * ring[j + 1]; return Math.abs(s) }))
    return map.map(r => ({ r, a: area(r) })).sort((x, y) => y.a - x.a).map(x => x.r)
}
/** 去過幾趟 → 顏色深淺 1～4 */
export const visitLevel = (trips: number) => (trips >= 5 ? 4 : trips >= 3 ? 3 : trips)

/** 地圖簡化過，海邊的點可能落在海上：找最近的一塊，太遠就不算 */
export function regionOf(lat: number, lng: number, map: Region[]): number | null {
    if (lat < 21 || lat > 46 || lng < 117 || lng > 147) return null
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
