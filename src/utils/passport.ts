/**
 * 旅行護照（R2）：每趟結束後替自己存一份「護照頁」，跨行程看足跡與徽章。
 *
 * 每人每趟一份，只放「我」的評價（旅伴的讚雷不混進我的偏好）。
 * 純函式：資料從回顧（utils/recap）整理出來，存取放在 services/passport。
 * 之後「經驗回流」（下一趟帶入沒去成的想去、AI 參考過去讚雷）也讀這份資料。
 */
import type { Currency, Destination, Guide } from '../stores/types'
import type { Recap, RecapDiary } from './recap'
import { CITIES, COUNTRY_NAMES, countryFlag } from '../data/cities'
import { resolveDestination } from '../data/destinations'
import { distanceKm } from '../services/tripCheck'
import { convertAmount } from './eventForm'

export const PASSPORT_VERSION = 1
/** 長度上限（firestore.rules 也有一樣的檢查） */
export const PASSPORT_LIMITS = { path: 300, places: 100, wishlist: 100, moments: 60, cities: 40, text: 120 }

export interface PassportPlace { name: string; lat?: number; lng?: number; cat: string }
export interface PassportWish { name: string; desc: string; lat?: number; lng?: number; tags: string[]; thumb?: string; must: boolean }
/** 每天一句（「去年今日」用） */
export interface PassportMoment { date: string; text: string; photo?: string }

export interface PassportEntry {
    v: number
    title: string
    /** 國家代號（jp、kr…；自訂目的地是 custom） */
    country: string
    countryName: string
    cities: string[]
    start: string
    end: string
    days: number
    spots: number
    km: number
    path: { lat: number; lng: number }[]
    cover?: string
    /** 我按讚的站 */
    liked: PassportPlace[]
    /** 我踩雷的站 */
    disliked: PassportPlace[]
    /** 沒去成的想去 */
    wishlist: PassportWish[]
    /** 每人花費（換算新台幣） */
    spendTwd?: number
    perDayTwd?: number
    spotsPerDay: number
    moments: PassportMoment[]
    /** 有沒有自駕 */
    drive: boolean
    /** 我寫了幾天日記 */
    diaryDays: number
    /** 這趟記了幾筆帳 */
    expenses: number
    updatedAt: string
}

export interface PassportInput {
    recap: Recap
    diaries: RecapDiary[]
    myUid: string
    guides: Record<string, Guide>
    destination?: Destination | null
    currencies: Record<string, Currency>
    base: string
    expenseCount: number
    now?: Date
}

const VISIT = new Set(['fun', 'food', 'shop'])
const round5 = (n: number) => Math.round(n * 1e5) / 1e5
const clip = (s: string, n: number) => (Array.from(s || '').length > n ? Array.from(s).slice(0, n - 1).join('') + '…' : s || '')
/** 本機照片（data: 網址）太大，不放進護照 */
const keepUrl = (u?: string | null) => (u && !u.startsWith('data:') && u.length <= 1000 ? u : undefined)
const hasPt = <T extends { lat?: number; lng?: number }>(p: T): p is T & { lat: number; lng: number } => p.lat != null && p.lng != null

/** 平均取樣到最多 n 點（保留頭尾） */
export function downsample<T>(list: T[], n: number): T[] {
    if (list.length <= n) return list
    const out: T[] = []
    for (let i = 0; i < n; i++) out.push(list[Math.round((i * (list.length - 1)) / (n - 1))])
    return out
}

/** 離這個點最近、而且在城市半徑內的城市 */
export function nearestCity(p: { lat: number; lng: number }): { name: string; country: string } | null {
    let best: { name: string; country: string; d: number } | null = null
    for (const [name, country, lat, lng, r = 20] of CITIES) {
        const d = distanceKm(p, { lat, lng })
        if (d != null && d <= r && (!best || d < best.d)) best = { name, country, d }
    }
    return best ? { name: best.name, country: best.country } : null
}

export function buildPassportEntry(input: PassportInput): PassportEntry {
    const { recap } = input
    const stops = recap.days.flatMap(d => d.stops)
    const located = stops.filter(s => s.category !== 'flight').filter(hasPt)

    // 城市與國家：用座標對城市清單；對不到就用行程設定的目的地
    const cities: string[] = []
    const countryVotes = new Map<string, number>()
    located.forEach(s => {
        const c = nearestCity(s)
        if (!c) return
        countryVotes.set(c.country, (countryVotes.get(c.country) || 0) + 1)
        if (!cities.includes(c.name)) cities.push(c.name)
    })
    const dest = resolveDestination(input.destination)
    const voted = [...countryVotes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    const country = voted || dest.id
    const countryName = COUNTRY_NAMES[country] || dest.country
    if (!cities.length && dest.city) cities.push(dest.city)

    // 我的讚雷
    const stopById = new Map(stops.map(s => [s.id, s]))
    const liked = new Map<string, PassportPlace>()
    const disliked = new Map<string, PassportPlace>()
    input.diaries.filter(d => d.uid === input.myUid).forEach(d => Object.entries(d.ratings || {}).forEach(([id, r]) => {
        const s = stopById.get(id)
        if (!s) return
        const place: PassportPlace = { name: clip(s.title, 60), cat: s.category, ...(hasPt(s) ? { lat: round5(s.lat), lng: round5(s.lng) } : {}) }
        if (r === 'up') { liked.set(id, place); disliked.delete(id) } else if (r === 'down') { disliked.set(id, place); liked.delete(id) }
    }))

    // 沒去成的想去
    const wishlist: PassportWish[] = recap.wishlist.map(w => {
        const g = input.guides[w.key]
        const c = g?.location?.coordinates
        return {
            name: clip(w.title, 60), desc: clip(w.desc, PASSPORT_LIMITS.text), tags: (g?.tags || []).slice(0, 6).map(t => clip(t, 20)),
            must: w.must > 0,
            ...(c && c.length === 2 ? { lat: round5(c[0]), lng: round5(c[1]) } : {}),
            ...(keepUrl(w.thumb) ? { thumb: keepUrl(w.thumb) } : {}),
        }
    })

    // 每天一句（給「去年今日」）
    const moments: PassportMoment[] = recap.days.map(d => {
        const mine = d.entries.find(e => e.uid === input.myUid && e.text) || d.entries.find(e => e.text)
        const visits = d.stops.filter(s => VISIT.has(s.category)).slice(0, 3).map(s => s.title).join('、')
        const text = d.highlight ? `${d.highlight.title}${d.highlight.note ? `：${d.highlight.note}` : ''}` : mine?.text || visits
        const photo = d.photos.map(p => keepUrl(p.url)).find(Boolean)
        return { date: d.date, text: clip(text, PASSPORT_LIMITS.text), ...(photo ? { photo } : {}) }
    }).filter(m => m.date && m.text)

    const twdRate = input.currencies.TWD ? null : { TWD: { symbol: 'NT$', rate: 0.22, name: '' } }
    const toTwd = (n: number) => Math.round(convertAmount(n, input.base, 'TWD', { ...input.currencies, ...(twdRate || {}) }))
    const myDiaryDays = new Set(input.diaries.filter(d => d.uid === input.myUid && (d.text?.trim() || d.photos?.length || Object.keys(d.ratings || {}).length)).map(d => d.date)).size
    const days = recap.stats.days
    const cover = keepUrl(recap.cover)

    return {
        v: PASSPORT_VERSION,
        title: clip(recap.title || '我的旅程', 60),
        country,
        countryName,
        cities: cities.slice(0, PASSPORT_LIMITS.cities),
        start: recap.startDate,
        end: recap.endDate,
        days,
        spots: recap.stats.stops,
        km: recap.stats.km,
        path: downsample(located.map(s => ({ lat: round5(s.lat), lng: round5(s.lng) })), PASSPORT_LIMITS.path),
        ...(cover ? { cover } : {}),
        liked: [...liked.values()].slice(0, PASSPORT_LIMITS.places),
        disliked: [...disliked.values()].slice(0, PASSPORT_LIMITS.places),
        wishlist: wishlist.slice(0, PASSPORT_LIMITS.wishlist),
        ...(recap.spend.total > 0 ? { spendTwd: toTwd(recap.spend.perPerson), perDayTwd: toTwd(days ? recap.spend.perPerson / days : recap.spend.perPerson) } : {}),
        spotsPerDay: days ? Math.round((recap.stats.stops / days) * 10) / 10 : 0,
        moments: moments.slice(0, PASSPORT_LIMITS.moments),
        drive: recap.stats.transportTypes.includes('drive'),
        diaryDays: myDiaryDays,
        expenses: input.expenseCount,
        updatedAt: (input.now || new Date()).toISOString(),
    }
}

/** 比較用：拿掉更新時間（內容沒變就不重寫） */
export function passportFingerprint(e: PassportEntry): string {
    const { updatedAt: _u, ...rest } = e
    return JSON.stringify(rest)
}

// ── 護照頁：總數、徽章、去年今日 ──

export interface PassportTotals { trips: number; countries: number; cities: number; days: number; spots: number; km: number }

const cityKey = (e: PassportEntry, c: string) => `${e.country}:${c}`

export function passportTotals(entries: PassportEntry[]): PassportTotals {
    return {
        trips: entries.length,
        countries: new Set(entries.map(e => e.countryName)).size,
        cities: new Set(entries.flatMap(e => e.cities.map(c => cityKey(e, c)))).size,
        days: entries.reduce((s, e) => s + e.days, 0),
        spots: entries.reduce((s, e) => s + e.spots, 0),
        km: entries.reduce((s, e) => s + e.km, 0),
    }
}

export interface PassportBadge {
    id: string
    kind: 'country' | 'city' | 'milestone'
    /** emoji 或 FontAwesome 圖示 */
    emoji?: string
    icon?: string
    label: string
    sub: string
    earned: boolean
}

export function passportBadges(entries: PassportEntry[]): PassportBadge[] {
    const byStart = [...entries].sort((a, b) => a.start.localeCompare(b.start))
    const countries = new Map<string, { code: string; trips: number }>()
    const cities = new Map<string, { name: string; country: string; first: string }>()
    byStart.forEach(e => {
        const c = countries.get(e.countryName) || { code: e.country, trips: 0 }
        c.trips++
        countries.set(e.countryName, c)
        e.cities.forEach(name => { if (!cities.has(cityKey(e, name))) cities.set(cityKey(e, name), { name, country: e.countryName, first: e.start }) })
    })
    const t = passportTotals(entries)
    const expenses = entries.reduce((s, e) => s + e.expenses, 0)
    const ms = (id: string, icon: string, label: string, earned: boolean, progress: string): PassportBadge =>
        ({ id: `m:${id}`, kind: 'milestone', icon, label, sub: earned ? '達成' : progress, earned })
    return [
        ...[...countries.entries()].map(([name, c]) => ({ id: `country:${name}`, kind: 'country' as const, emoji: countryFlag(c.code), label: name, sub: `${c.trips} 趟`, earned: true })),
        ...[...cities.values()].map(c => ({ id: `city:${c.country}:${c.name}`, kind: 'city' as const, icon: 'fa-solid fa-city', label: c.name, sub: `${c.first.slice(0, 4)}・${c.country}`, earned: true })),
        ms('days10', 'fa-solid fa-calendar-check', '旅行 10 天', t.days >= 10, `${t.days} / 10 天`),
        ms('days30', 'fa-solid fa-calendar-days', '旅行 30 天', t.days >= 30, `${t.days} / 30 天`),
        ms('drive', 'fa-solid fa-car-side', '第一次自駕', entries.some(e => e.drive), '行程有自駕就達成'),
        ms('diary', 'fa-solid fa-pen-nib', '日記寫滿一整趟', entries.some(e => e.days > 0 && e.diaryDays >= e.days), '一趟每天都寫日記'),
        ms('expense30', 'fa-solid fa-receipt', '記帳 30 筆', expenses >= 30, `${expenses} / 30 筆`),
        ms('countries5', 'fa-solid fa-earth-asia', '去過 5 個國家', t.countries >= 5, `${t.countries} / 5 國`),
    ]
}

export interface OnThisDay { tripId: string; title: string; yearsAgo: number; moment: PassportMoment }

/** 今天剛好是過去某趟的旅行日期（月日相同、年份更早）：挑最近的那一年 */
export function onThisDay(entries: Record<string, PassportEntry>, todayIso: string): OnThisDay | null {
    const md = todayIso.slice(5, 10)
    const year = Number(todayIso.slice(0, 4))
    let best: OnThisDay | null = null
    Object.entries(entries).forEach(([tripId, e]) => e.moments.forEach(m => {
        const y = Number(m.date.slice(0, 4))
        if (m.date.slice(5, 10) !== md || !(y < year)) return
        const cand = { tripId, title: e.title, yearsAgo: year - y, moment: m }
        if (!best || cand.yearsAgo < best.yearsAgo || (cand.yearsAgo === best.yearsAgo && !best.moment.photo && m.photo)) best = cand
    }))
    return best
}
