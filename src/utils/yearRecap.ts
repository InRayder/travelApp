/** 年度回顧：把護照裡同一年出發的每一趟加起來。純函式，畫圖在 components/passport/yearDraw.ts */
import { foodName } from '../data/foodKinds'
import { kindName } from '../data/placeKinds'
import type { Sticker, TripFacts } from './collection'
import { passportTotals, type PassportEntry, type PassportTotals } from './passport'

export interface YearTrip { id: string; entry: PassportEntry }
export interface NextTrip { title: string; start: string; daysLeft: number }
/** 護照沒有存、要翻行程才知道的：和誰去、排了哪些、哪些沒去成。只有這台裝置上的行程才有 */
export interface TripSide {
    /** 旅伴的名字，不含自己 */
    mates: string[]
    /** 名單裡分不出哪個是自己，mates 多算了一個 */
    unsure: boolean
    /** 排進行程的地方有幾個 */
    planned: number
    /** 排了但記了沒去的 */
    skipped: string[]
    /** 沒排、臨時去的 */
    extra: number
}
export interface YearPeople {
    /** 出國幾趟、在國外幾天、一起出國的有幾個人（同名的算同一個） */
    abroad: number
    abroadDays: number
    abroadMates: number
    /** 國內也算的話有幾個人 */
    mates: number
    solo: number
    /** 每一趟幾個旅伴 */
    trips: { place: string; month: number; mates: number }[]
}
export interface YearPlan { planned: number; went: number; skipped: string[]; extra: number; /** 收進想去、還沒排進行程的 */ wishes: number; /** 排好還沒出發的行程 */ upcoming: number }
/** 圖鑑到現在的進度 */
export interface YearProgress { label: string; have: number; all: number }
export interface YearRecap {
    year: number
    /** 是今年 */
    live: boolean
    /** 今年還早（12 月以前），之後可能還有旅行 */
    early: boolean
    totals: PassportTotals
    /** 照出發日排 */
    trips: YearTrip[]
    /** 12 個月：那個月在外面幾天、去哪（好幾趟時寫待最久的）、是第幾趟（配色用） */
    months: { days: number; place: string; trip: number }[]
    /** 去過的城市，照去的順序 */
    cities: string[]
    countries: string[]
    /** 按讚的地方，去了兩趟以上的在前面 */
    liked: { name: string; note: string }[]
    likedCount: number
    /** 還沒去成的想去 */
    wishes: string[]
    /** 今年拿到幾張貼紙 */
    stickerCount: number
    /** 每一種挑一張，城市在前面 */
    stickers: Sticker[]
    photos: string[]
    /** 每人花費加起來（台幣）；都沒記帳是 0 */
    spendTwd: number
    next: NextTrip | null
    people: YearPeople | null
    plan: YearPlan | null
    /** 翻得到行程的有幾趟；比全部少的時候，人數和計畫要註明 */
    known: number
    /** 去最多的類型 */
    tops: { name: string; n: number }[]
    progress: YearProgress[]
    nums: { label: string; n: number; unit: string }[]
}

const DAY = 86_400_000
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const uniq = <T,>(l: T[]) => [...new Set(l)]
const yearOf = (iso: string) => Number(iso.slice(0, 4)) || 0
const same = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 有旅行的每一年，新的在前面；跨年的算在出發那年 */
export const yearsOf = (trips: YearTrip[]) => uniq(trips.map(t => yearOf(t.entry.start)).filter(Boolean)).sort((a, b) => b - a)

/** 一趟玩哪裡：只有一座城市就寫城市，不然寫國家 */
const placeOf = (e: PassportEntry) => (e.cities.length === 1 ? e.cities[0] : e.countryName) || e.cities[0] || e.title

function monthsOf(trips: YearTrip[], year: number): YearRecap['months'] {
    const per: Map<number, number>[] = Array.from({ length: 12 }, () => new Map())
    trips.forEach(({ entry: e }, i) => {
        const from = at(e.start), to = Math.max(from, at(e.end) || from)
        if (!from) return
        for (let t = from; t <= to && t < from + 400 * DAY; t += DAY) {
            const d = new Date(t)
            if (d.getUTCFullYear() === year) per[d.getUTCMonth()].set(i, (per[d.getUTCMonth()].get(i) || 0) + 1)
        }
    })
    return per.map(m => {
        const top = [...m].sort((a, b) => b[1] - a[1])[0]
        // 早上回來、下午又出發的那天會算兩次，最多就是 31 天
        return top ? { days: Math.min(31, [...m.values()].reduce((s, n) => s + n, 0)), place: placeOf(trips[top[0]].entry), trip: top[0] } : { days: 0, place: '', trip: -1 }
    })
}

const isAbroad = (e: PassportEntry) => e.country !== 'tw' && e.countryName !== '台灣'
function peopleOf(trips: YearTrip[], sides: Record<string, TripSide>): YearPeople | null {
    const known = trips.filter(t => sides[t.id])
    if (!known.length) return null
    /** 分不出自己的那幾趟，自己會混在名單裡，總數扣掉一個 */
    const count = (l: YearTrip[]) => Math.max(0, new Set(l.flatMap(t => sides[t.id].mates.map(same))).size - (l.some(t => sides[t.id].unsure) ? 1 : 0))
    const of = (t: YearTrip) => Math.max(0, sides[t.id].mates.length - (sides[t.id].unsure ? 1 : 0)), out = trips.filter(t => isAbroad(t.entry))
    return {
        abroad: out.length, abroadDays: out.reduce((n, t) => n + t.entry.days, 0), abroadMates: count(known.filter(t => isAbroad(t.entry))),
        mates: count(known), solo: known.filter(t => !of(t)).length,
        trips: known.map(t => ({ place: placeOf(t.entry), month: Number(t.entry.start.slice(5, 7)), mates: of(t) })),
    }
}
/** 去過的地方照類型數，同一個地方去幾次都算一個 */
function topsOf(facts: TripFacts[]): YearRecap['tops'] {
    const seen = new Map<string, Set<string>>()
    for (const p of facts.flatMap(f => f.places)) for (const name of [p.k && kindName(p.k), p.f && foodName(p.f)]) {
        if (name && p.n) seen.set(name, (seen.get(name) || new Set()).add(same(p.n)))
    }
    return [...seen].map(([name, s]) => ({ name, n: s.size })).sort((a, b) => b.n - a.n).slice(0, 5)
}

export interface YearExtra {
    today: string
    stickers?: Sticker[]
    next?: NextTrip | null
    /** 行程 id → 圖鑑那份「去了哪些地方」 */
    facts?: Record<string, TripFacts>
    sides?: Record<string, TripSide>
    progress?: YearProgress[]
    upcoming?: number
}
export function buildYearRecap(year: number, all: YearTrip[], extra: YearExtra): YearRecap | null {
    const trips = all.filter(t => yearOf(t.entry.start) === year).sort((a, b) => a.entry.start.localeCompare(b.entry.start))
    if (!trips.length) return null
    const entries = trips.map(t => t.entry)

    const liked = new Map<string, { name: string; trips: string[] }>()
    for (const e of entries) for (const p of e.liked) {
        const l = liked.get(same(p.name)) || { name: p.name, trips: [] }
        if (!l.trips.includes(e.title)) l.trips.push(e.title)
        liked.set(same(p.name), l)
    }
    // 每一趟輪流挑，不會三個都是同一趟的
    const turn = new Map<string, number>()
    const picks = [...liked.values()].map(l => {
        const n = turn.get(l.trips[0]) || 0
        turn.set(l.trips[0], n + 1)
        return { l, n }
    }).sort((a, b) => b.l.trips.length - a.l.trips.length || a.n - b.n)

    const wish = entries.flatMap(e => e.wishlist).filter(w => !liked.has(same(w.name)))
    const got = (extra.stickers || []).filter(s => yearOf(s.date) === year)
    const sides = extra.sides || {}, mine = trips.flatMap(t => sides[t.id] || []), facts = trips.flatMap(t => extra.facts?.[t.id] || [])
    const totals = passportTotals(entries), planned = mine.reduce((n, s) => n + s.planned, 0), skipped = mine.flatMap(s => s.skipped)
    const moves = facts.flatMap(f => f.moves), sum = (l: number[]) => l.reduce((a, b) => a + b, 0)
    const kinds = new Map<string, Sticker>()
    got.forEach(s => { if (!kinds.has(s.id)) kinds.set(s.id, s) })
    const order = ['city', 'region', 'ach', 'food', 'kind']
    return {
        year, live: yearOf(extra.today) === year, early: yearOf(extra.today) === year && Number(extra.today.slice(5, 7)) < 12, totals, trips,
        months: monthsOf(trips, year),
        cities: uniq(entries.flatMap(e => e.cities)), countries: uniq(entries.map(e => e.countryName).filter(Boolean)),
        liked: picks.slice(0, 3).map(({ l }) => ({ name: l.name, note: l.trips.length > 1 ? `去了 ${l.trips.length} 趟都按讚` : l.trips[0] })),
        likedCount: liked.size,
        wishes: uniq([...wish.filter(w => w.must), ...wish].map(w => w.name)).slice(0, 4),
        stickerCount: got.length,
        stickers: [...kinds.values()].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type)),
        // 每趟的封面先放，再放每天的照片
        photos: uniq([...entries.map(e => e.cover), ...entries.flatMap(e => e.moments.map(m => m.photo))].filter((u): u is string => !!u)).slice(0, 6),
        spendTwd: entries.reduce((s, e) => s + (e.spendTwd || 0), 0),
        next: extra.next || null,
        people: peopleOf(trips, sides), known: mine.length,
        plan: planned ? { planned, went: planned - skipped.length, skipped, extra: sum(mine.map(s => s.extra)), wishes: new Set(wish.map(w => same(w.name))).size, upcoming: extra.upcoming || 0 } : null,
        tops: topsOf(facts), progress: extra.progress || [],
        nums: [
            { label: '搭了電車', n: sum(moves.map(m => m.rail)), unit: '段' },
            { label: '飛了', n: sum(moves.map(m => m.fly)), unit: '公里' },
            { label: '平均一天去', n: totals.days ? Math.round(totals.spots / totals.days * 10) / 10 : 0, unit: '個地方' },
            { label: '最長的一趟', n: Math.max(...entries.map(e => e.days)), unit: '天' },
            { label: '寫了日記', n: sum(entries.map(e => e.diaryDays)), unit: '天' },
            { label: '記了帳', n: sum(entries.map(e => e.expenses)), unit: '筆' },
        ].filter(x => x.n > 0),
    }
}

export type YearCard = 'cover' | 'months' | 'map' | 'people' | 'plan' | 'nums' | 'best' | 'stickers' | 'collect' | 'end'
export const YEAR_CARDS: Record<YearCard, string> = { cover: '封面', months: '每個月都在哪', map: '去了哪些地方', people: '和誰出門', plan: '計畫和實際', nums: '這一年的數字', best: '最愛和還想去', stickers: '收集到的貼紙', collect: '收集進度', end: '下一趟' }
/** 沒東西可寫的那張就不放 */
export const yearCards = (r: YearRecap): YearCard[] => (Object.keys(YEAR_CARDS) as YearCard[]).filter(k => ({
    cover: true, months: true, end: true, map: r.cities.length + r.countries.length > 0, people: !!r.people, plan: !!r.plan, nums: r.nums.length > 2,
    best: r.liked.length + r.wishes.length > 0, stickers: r.stickerCount > 0, collect: r.tops.length > 0,
})[k])

/** 還沒出發的行程裡最近的一趟 */
export function nextTripOf(trips: { title: string; start: string }[], today: string): NextTrip | null {
    const t = trips.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.start) && x.start > today).sort((a, b) => a.start.localeCompare(b.start))[0]
    return t ? { title: t.title, start: t.start, daysLeft: Math.round((at(t.start) - at(today)) / DAY) } : null
}
