/**
 * 票券試算：整理每段車資，找出一張票券哪幾天用最划算、每人省多少。
 * 金額都是每人；AI 只負責找候選，划不划算由這裡算。
 */
import type { Currency, Day, Event, Transport, TransportPass } from '../stores/types'
import { convertAmount } from './eventForm'
import { fareOf, forEachLeg, isPriced } from './passLegs'
import { safeUrl } from './lastTrain'

export interface PassLeg {
    key: string
    dayIndex: number
    type: Transport['type']
    /** 「博多駅 → 由布院」 */
    route: string
    /** 業者、路線 */
    label: string
    company: string
    /** 單買票價（顯示幣別），0 是不知道 */
    fare: number
    /** 這站用的幣別，存票價時換回來 */
    currency?: string
    fareAi: boolean
    passId?: string
}

const RIDES = new Set<Transport['type']>(['public', 'express', 'ferry'])
/** 核對超過 30 天，票價可能變了 */
export const STALE_DAYS = 30

/** 能用票券搭的交通段：電車、公車、特急、船（走路、計程車、自駕、飛機不算） */
export function collectLegs(days: Day[], base: string, currencies: Record<string, Currency>): PassLeg[] {
    const prev = new Map<Event, Event | undefined>()
    days.forEach(d => (d.events || []).forEach((e, i, list) => prev.set(e, list[i - 1])))
    const out: PassLeg[] = []
    forEachLeg(days, (e, t, key, dayIndex) => {
        if (!RIDES.has(t.type)) return
        const fare = fareOf(e, t)
        const from = prev.get(e)
        // 「交通」類的站本身就是一趟車，標題通常就寫了起訖
        const route = e.category === 'transport' ? e.title : [from?.title, e.title].filter(Boolean).join(' → ')
        out.push({
            key, dayIndex, type: t.type, route,
            label: [t.company, t.line, t.direction ? `往${t.direction}` : ''].filter(Boolean).join(' '),
            company: t.company || '',
            fare: e.currency && e.currency !== base ? convertAmount(fare, e.currency, base, currencies) : fare,
            ...(e.currency ? { currency: e.currency } : {}),
            fareAi: !!t.fareAi,
            ...(t.passId ? { passId: t.passId } : {}),
        })
    })
    return out
}

const norm = (s: string) => s.toLowerCase().replace(/[\s・·（）()]/g, '').replace(/鉄/g, '鐵').replace(/鐵路/g, '鐵')

/** 這張票券預設能搭哪些段：使用者勾過就照勾的，不然已綁定的＋業者名稱對得上的（只寫「JR」分不出是哪一家，不算） */
export function defaultCover(pass: Pick<TransportPass, 'covers' | 'coverKeys'> & { id?: string }, legs: PassLeg[]): Set<string> {
    if (pass.coverKeys) return new Set(legs.filter(l => pass.coverKeys!.includes(l.key)).map(l => l.key))
    const covers = norm(pass.covers || '')
    return new Set(legs.filter(l => (pass.id && l.passId === pass.id)
        || (covers && norm(l.company).length >= 2 && norm(l.company) !== 'jr' && covers.includes(norm(l.company)))).map(l => l.key))
}

export interface PassPlan {
    /** 用在哪幾天（0 起算） */
    dayIndexes: number[]
    /** 這幾天能搭的段 */
    keys: string[]
    /** 這些段單買合計 */
    fares: number
    price: number
    /** 每人省多少，負的是買了比較貴 */
    saved: number
    /** 沒有票價、當 0 元算的段數 */
    missing: number
}

export interface PassInput { price: number; days?: number; flexible?: boolean }

/**
 * 找出最划算的用法。連續的票券每一個開始日都試一次；任選日的挑車資最高的幾天。
 * startDay 有給就固定從那天開始用。
 */
export function bestPlan(pass: PassInput, cover: Set<string>, legs: PassLeg[], dayCount: number, startDay?: number): PassPlan {
    const span = Math.max(1, Math.round(pass.days || 1))
    const usable = legs.filter(l => cover.has(l.key))
    const daySum = Array.from({ length: dayCount }, (_, i) => usable.filter(l => l.dayIndex === i).reduce((s, l) => s + l.fare, 0))
    const rides = (i: number) => usable.filter(l => l.dayIndex === i).length
    let dayIndexes: number[] = []
    if (pass.flexible) {
        dayIndexes = daySum.map((_, i) => i).filter(rides)
            .sort((a, b) => daySum[b] - daySum[a] || a - b).slice(0, span).sort((a, b) => a - b)
    } else {
        const range = (start: number) => Array.from({ length: Math.min(span, dayCount - start) }, (_, i) => start + i)
        const total = (ds: number[]) => ds.reduce((s, i) => s + daySum[i], 0)
        const count = (ds: number[]) => ds.reduce((s, i) => s + rides(i), 0)
        const starts = startDay !== undefined ? [startDay] : daySum.map((_, i) => i)
        for (const s of starts) {
            if (s < 0 || s >= dayCount) continue
            const ds = range(s)
            const diff = total(ds) - total(dayIndexes) || count(ds) - count(dayIndexes)
            // 一樣划算時，選第一天就搭得到車的開始日
            if (!dayIndexes.length || diff > 0 || (diff === 0 && !rides(dayIndexes[0]) && rides(s))) dayIndexes = ds
        }
    }
    const used = usable.filter(l => dayIndexes.includes(l.dayIndex))
    const fares = used.reduce((s, l) => s + l.fare, 0)
    return { dayIndexes, keys: used.map(l => l.key), fares, price: pass.price, saved: fares - pass.price, missing: used.filter(l => !l.fare).length }
}

export interface PassCombo {
    /** 建議買的票券（輸入的順序編號） */
    picks: number[]
    /** 每段由哪一張搭 */
    legs: Map<string, number>
    /** 全部單買、照建議買，每人多少 */
    single: number
    best: number
    saved: number
}

/** 好幾張票券一起看，怎麼買最省。同一段兩張都能搭只算一次。 */
export function bestCombo(plans: (PassPlan | null)[], legs: PassLeg[]): PassCombo {
    const fare = new Map(legs.map(l => [l.key, l.fare]))
    const single = legs.reduce((s, l) => s + l.fare, 0)
    // 單獨買就不划算的，跟別張一起買只會更不划算；最多看省最多的 10 張
    const good = plans.map((p, i) => ({ p, i })).filter((x): x is { p: PassPlan; i: number } => !!x.p && x.p.saved > 0)
        .sort((a, b) => b.p.saved - a.p.saved).slice(0, 10)
    let out: PassCombo = { picks: [], legs: new Map(), single, best: single, saved: 0 }
    for (let mask = 1; mask < 1 << good.length; mask++) {
        const chosen = good.filter((_, b) => mask & (1 << b))
        const covered = new Map<string, number>()
        for (const { p, i } of chosen) for (const k of p.keys) if (!covered.has(k)) covered.set(k, i)
        let saved = -chosen.reduce((s, { p }) => s + p.price, 0)
        for (const k of covered.keys()) saved += fare.get(k) || 0
        if (saved > out.saved) out = { picks: chosen.map(c => c.i), legs: covered, single, best: single - saved, saved }
    }
    return out
}

/** 票券價格換成顯示幣別 */
export function passPrice(pass: Pick<TransportPass, 'price' | 'currency'>, base: string, currencies: Record<string, Currency>): number {
    const price = Math.max(0, Number(pass.price) || 0)
    return pass.currency && pass.currency !== base ? convertAmount(price, pass.currency, base, currencies) : price
}

/** 有票價、而且有交通段在用的票券，每人合計（預算用） */
export function adoptedPassCost(passes: TransportPass[], days: Day[], base: string, currencies: Record<string, Currency>): number {
    const used = new Set<string>()
    forEachLeg(days, (_e, t) => { if (t.passId) used.add(t.passId) })
    return passes.filter(p => isPriced(p) && used.has(p.id)).reduce((s, p) => s + passPrice(p, base, currencies), 0)
}

/** 核對日期距今幾天，沒核對過回傳 null */
export function checkedDaysAgo(checkedAt: string | undefined, now = new Date()): number | null {
    if (!checkedAt) return null
    const t = Date.parse(`${checkedAt}T00:00:00`)
    return Number.isNaN(t) ? null : Math.max(0, Math.floor((now.getTime() - t) / 86_400_000))
}

export const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, '')

/** 票券的官網連結；沒填（或不是 https）就給搜尋官網的連結 */
export function passSite(pass: { name: string; source?: string }): { official: boolean; url: string; label: string } {
    const url = safeUrl(pass.source)
    return url
        ? { official: true, url, label: `看官網 ${hostOf(url)}` }
        : { official: false, url: `https://www.google.com/search?q=${encodeURIComponent(`${pass.name} 官網`)}`, label: '找官網' }
}
