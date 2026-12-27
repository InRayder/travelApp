/** 年度回顧：把護照裡同一年出發的每一趟加起來。純函式，畫圖在 components/passport/yearDraw.ts */
import type { Sticker } from './collection'
import { passportTotals, type PassportEntry, type PassportTotals } from './passport'

export interface YearTrip { id: string; entry: PassportEntry }
export interface NextTrip { title: string; start: string; daysLeft: number }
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

export function buildYearRecap(year: number, all: YearTrip[], extra: { stickers?: Sticker[]; today: string; next?: NextTrip | null }): YearRecap | null {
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
    const kinds = new Map<string, Sticker>()
    got.forEach(s => { if (!kinds.has(s.id)) kinds.set(s.id, s) })
    const order = ['city', 'region', 'ach', 'food', 'kind']
    return {
        year, live: yearOf(extra.today) === year, early: yearOf(extra.today) === year && Number(extra.today.slice(5, 7)) < 12, totals: passportTotals(entries), trips,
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
    }
}

export type YearCard = 'cover' | 'months' | 'map' | 'best' | 'stickers' | 'end'
export const YEAR_CARDS: Record<YearCard, string> = { cover: '封面', months: '每個月都在哪', map: '去了哪些地方', best: '最愛和還想去', stickers: '收集到的貼紙', end: '下一趟' }
/** 沒東西可寫的那張就不放 */
export const yearCards = (r: YearRecap): YearCard[] => (Object.keys(YEAR_CARDS) as YearCard[]).filter(k =>
    k === 'best' ? r.liked.length + r.wishes.length > 0 : k === 'stickers' ? r.stickerCount > 0 : k === 'map' ? r.cities.length + r.countries.length > 0 : true)

/** 還沒出發的行程裡最近的一趟 */
export function nextTripOf(trips: { title: string; start: string }[], today: string): NextTrip | null {
    const t = trips.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.start) && x.start > today).sort((a, b) => a.start.localeCompare(b.start))[0]
    return t ? { title: t.title, start: t.start, daysLeft: Math.round((at(t.start) - at(today)) / DAY) } : null
}
