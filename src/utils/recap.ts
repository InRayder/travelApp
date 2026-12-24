/**
 * 旅程回顧（R1）：用已經有的資料整理出一份回顧，不用 AI 也完整。
 * - 行程（每站、交通、每天亮點）
 * - 一分鐘日記（照片、一句話、心情、每站讚／雷）
 * - 記帳與行前預算
 * - 攻略想去池（沒去成的）
 * 純函式，畫面（RecapView）與之後的圖卡、護照都用這裡的結果。
 */
import type { Category, Currency, Day, Event, Expense, Guide, Transport, TripBudget } from '../stores/types'
import { expensesInCurrency, spendingOnly } from './settlementUtil'
import { dayIsoDate } from './today'
import { distanceKm } from '../services/tripCheck'
import { dayMoves, type DayMoves } from './recapScene'

export type RecapRating = 'up' | 'down'

/** 回顧需要的日記欄位（跟 services/diary 的 DiaryEntry 相容） */
export interface RecapDiary {
    date: string
    uid: string
    name: string
    text: string
    mood: string
    ratings: Record<string, RecapRating>
    photos: { url: string; path?: string }[]
    updatedAt?: string
}

export interface RecapInput {
    title: string
    startDate: string
    days: Day[]
    expenses: Expense[]
    currencies: Record<string, Currency>
    /** 預設幣別 */
    base: string
    categories: Category[]
    budget?: TripBudget | null
    /** 旅伴人數（算每人花費） */
    people: number
    diaries: RecapDiary[]
    /** 記了「沒去」的站（行程 id）：不算進回顧、足跡和護照 */
    skipped?: Set<string>
    guides: Record<string, Guide>
    /** 攻略的想去分數（一定要 3 分、想去 1 分），沒有投票功能時可以不給 */
    scoreOf?: (guideId: string) => { score: number; must: number; love: number }
    /** 日記作者的顯示名稱 */
    nameOf?: (uid: string, fallback: string) => string
}

export interface RecapStop {
    id: string
    title: string
    category: Event['category']
    lat?: number
    lng?: number
    time: string
}

export interface RecapDay {
    index: number
    date: string
    dateStr: string
    highlight: { title: string; note?: string } | null
    stops: RecapStop[]
    photos: { url: string; by: string }[]
    entries: { uid: string; name: string; mood: string; text: string }[]
    /** 這天主要搭什麼（圖卡挑素材用） */
    moves?: DayMoves
}

export interface RecapSpot {
    id: string
    title: string
    day: number
    up: number
    down: number
    upBy: string[]
    downBy: string[]
}

export interface RecapCategorySpend { id: string; name: string; icon: string; amount: number; pct: number }

export interface RecapSpend {
    total: number
    perPerson: number
    perDay: number
    byCategory: RecapCategorySpend[]
    biggest: { title: string; amount: number; date: string } | null
    count: number
    budgetTotal: number | null
}

export interface RecapQuote { uid: string; name: string; text: string; date: string; mood: string }

export interface RecapWish { key: string; title: string; desc: string; must: number; love: number; score: number; thumb?: string }

export interface RecapStats {
    days: number
    stops: number
    km: number
    transportTypes: Transport['type'][]
    diaries: number
    photos: number
    writers: number
}

export interface Recap {
    title: string
    startDate: string
    endDate: string
    stats: RecapStats
    days: RecapDay[]
    cover: string | null
    spend: RecapSpend
    favorites: RecapSpot[]
    letdowns: RecapSpot[]
    quotes: RecapQuote[]
    wishlist: RecapWish[]
    /** 有沒有可以看的東西（沒有任何行程時畫面改顯示提示） */
    empty: boolean
}

/** 「去了哪裡」只算景點、美食、購物（住宿、交通、航班不算一站） */
const VISIT = new Set<Event['category']>(['fun', 'food', 'shop'])

const byTime = (a: Event, b: Event) => (a.time || '').localeCompare(b.time || '')

function dayKm(events: Event[]): number {
    const pts = [...events].sort(byTime).filter(e => e.lat != null && e.lng != null)
    let km = 0
    for (let i = 1; i < pts.length; i++) {
        const d = distanceKm(pts[i - 1], pts[i])
        // 超過 300 公里多半是航班或座標填錯，不算進移動距離
        if (d != null && d < 300) km += d
    }
    return km
}

export function buildRecap(source: RecapInput): Recap {
    const skipped = source.skipped
    const input = skipped?.size ? { ...source, days: source.days.map(d => ({ ...d, events: d.events.filter(e => !e.id || !skipped.has(e.id)) })) } : source
    const nameOf = input.nameOf || ((_uid: string, fallback: string) => fallback || '旅伴')
    const dates = input.days.map((_, i) => input.startDate ? dayIsoDate(input.startDate, i) : '')
    const dateSet = new Set(dates.filter(Boolean))
    const diaries = input.diaries.filter(d => dateSet.has(d.date))

    // 每站 id → 第幾天、標題
    const stopIndex = new Map<string, { title: string; day: number }>()
    input.days.forEach((d, i) => d.events.forEach(e => { if (e.id) stopIndex.set(e.id, { title: e.title, day: i + 1 }) }))

    const days: RecapDay[] = input.days.map((d, i) => {
        const date = dates[i]
        const entries = diaries.filter(e => e.date === date)
            .sort((a, b) => (a.updatedAt || '').localeCompare(b.updatedAt || ''))
        return {
            index: i,
            date,
            dateStr: d.dateStr,
            highlight: d.highlight?.title ? { title: d.highlight.title, ...(d.highlight.note ? { note: d.highlight.note } : {}) } : null,
            stops: [...d.events].sort(byTime).map(e => ({
                id: e.id || `${i}-${e.title}`, title: e.title, category: e.category, time: e.time,
                ...(e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : {}),
            })),
            photos: entries.flatMap(e => (e.photos || []).map(p => ({ url: p.url, by: nameOf(e.uid, e.name) }))),
            entries: entries
                .filter(e => e.text?.trim() || e.mood)
                .map(e => ({ uid: e.uid, name: nameOf(e.uid, e.name), mood: e.mood, text: (e.text || '').trim() })),
            moves: dayMoves(d.events),
        }
    })

    // 數字一覽
    const allEvents = input.days.flatMap(d => d.events)
    const transportTypes = [...new Set(allEvents.flatMap(e => (e.transports || []).map(t => t.type)))]
    const stats: RecapStats = {
        days: input.days.length,
        stops: allEvents.filter(e => VISIT.has(e.category)).length,
        km: Math.round(input.days.reduce((s, d) => s + dayKm(d.events), 0)),
        transportTypes,
        diaries: diaries.length,
        photos: diaries.reduce((s, d) => s + (d.photos?.length || 0), 0),
        writers: new Set(diaries.map(d => d.uid)).size,
    }

    // 花費
    const spent = expensesInCurrency(spendingOnly(input.expenses), input.base, input.currencies)
    const total = spent.reduce((s, e) => s + (Number(e.amount) || 0), 0)
    const catTotals = new Map<string, number>()
    spent.forEach(e => catTotals.set(e.category, (catTotals.get(e.category) || 0) + (Number(e.amount) || 0)))
    const byCategory: RecapCategorySpend[] = [...catTotals.entries()]
        .filter(([, v]) => v > 0)
        .map(([id, amount]) => {
            const c = input.categories.find(x => x.id === id)
            return { id, name: c?.name || id, icon: c?.icon || 'fa-solid fa-tag', amount, pct: total ? Math.round(amount / total * 100) : 0 }
        })
        .sort((a, b) => b.amount - a.amount)
    const top = spent.reduce<Expense | null>((m, e) => (!m || e.amount > m.amount ? e : m), null)
    const budgetTotal = input.budget
        ? (input.budget.total || Object.values(input.budget.categories || {}).reduce((s, v) => s + (Number(v) || 0), 0) || null)
        : null
    const spend: RecapSpend = {
        total,
        perPerson: input.people > 0 ? total / input.people : total,
        perDay: input.days.length ? total / input.days.length : total,
        byCategory,
        biggest: top ? { title: top.title, amount: top.amount, date: top.date } : null,
        count: spent.length,
        // 預算的幣別跟現在的預設幣別不同時不比較（避免數字對不上）
        budgetTotal: budgetTotal && (!input.budget?.currency || input.budget.currency === input.base) ? budgetTotal : null,
    }

    // 愛店與雷點：彙整每篇日記的讚／雷
    const tally = new Map<string, RecapSpot>()
    diaries.forEach(d => Object.entries(d.ratings || {}).forEach(([id, r]) => {
        const stop = stopIndex.get(id)
        if (!stop) return
        const t = tally.get(id) || { id, title: stop.title, day: stop.day, up: 0, down: 0, upBy: [], downBy: [] }
        const who = nameOf(d.uid, d.name)
        if (r === 'up') { t.up++; t.upBy.push(who) } else if (r === 'down') { t.down++; t.downBy.push(who) }
        tally.set(id, t)
    }))
    const spots = [...tally.values()]
    const favorites = spots.filter(s => s.up > s.down).sort((a, b) => b.up - a.up || a.down - b.down || a.day - b.day).slice(0, 5)
    const letdowns = spots.filter(s => s.down > s.up).sort((a, b) => b.down - a.down || a.up - b.up || a.day - b.day).slice(0, 3)

    // 旅伴語錄：每人挑一句（最長的那句，通常最有內容）
    const quoteBy = new Map<string, RecapQuote>()
    diaries.forEach(d => {
        const text = (d.text || '').trim()
        if (!text) return
        const prev = quoteBy.get(d.uid)
        if (!prev || text.length > prev.text.length) quoteBy.set(d.uid, { uid: d.uid, name: nameOf(d.uid, d.name), text, date: d.date, mood: d.mood })
    })
    const quotes = [...quoteBy.values()].sort((a, b) => a.date.localeCompare(b.date))

    // 下次還想去：還在「想去」、行程上也沒有的攻略，依票數排序
    // 行程上有連到的攻略算去過了（例如攻略還標「想去」但其實排進行程走過）
    const linked = new Set(allEvents.map(e => e.linkedGuide).filter(Boolean) as string[])
    const wishlist: RecapWish[] = Object.entries(input.guides)
        .filter(([key, g]) => g.status === 'want_to_go' && !linked.has(key))
        .map(([key, g]) => {
            const s = input.scoreOf?.(g.id || key) || { score: 0, must: 0, love: 0 }
            return { key, title: key, desc: g.desc || '', must: s.must, love: s.love, score: s.score, ...(g.thumbnail_url ? { thumb: g.thumbnail_url } : {}) }
        })
        .sort((a, b) => b.score - a.score)

    // 封面：第一張日記照片
    const cover = days.find(d => d.photos.length)?.photos[0]?.url || null

    return {
        title: input.title,
        startDate: dates[0] || '',
        endDate: dates[dates.length - 1] || '',
        stats,
        days,
        cover,
        spend,
        favorites,
        letdowns,
        quotes,
        wishlist,
        empty: allEvents.length === 0,
    }
}
