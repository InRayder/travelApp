/**
 * 我的信用卡：海外回饋扣掉國外交易手續費後實拿多少。
 * 只比較自己填的卡，不推薦辦卡；不存卡號。
 */
import type { Currency, Expense } from '../stores/types'
import { convertAmount } from './eventForm'
import { safeUrl } from './lastTrain'

export interface MyCard {
    id: string
    name: string
    /** 海外一般消費回饋 % */
    rate: number
    /** 國外交易手續費 % */
    fee: number
    /** 加碼通路的回饋 %（含基本回饋） */
    bonusRate?: number
    /** 哪些通路有加碼、要不要登錄 */
    note?: string
    /** 每期回饋上限（台幣）；有加碼時是加碼那部分的上限，一般回饋不限 */
    cap?: number
    /** 活動到哪一天 YYYY-MM-DD */
    until?: string
    /** 官網活動頁 */
    source?: string
    checkedAt?: string
}

/** 跟 firestore.rules 的 cardsOk 一致 */
export const MAX_CARDS = 8
export const DEFAULT_FEE = 1.5

const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const pct = (v: unknown) => Math.min(100, Math.max(0, Math.round((Number(v) || 0) * 100) / 100))
export const isoDate = (v: unknown) => {
    const s = text(v, 10)
    return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : ''
}

export function cleanCard(raw: any): MyCard | null {
    const name = text(raw?.name, 40)
    const id = text(raw?.id, 40)
    if (!name || !id) return null
    const card: MyCard = { id, name, rate: pct(raw.rate), fee: raw.fee === undefined || raw.fee === '' ? DEFAULT_FEE : pct(raw.fee) }
    const bonusRate = pct(raw.bonusRate)
    const cap = Math.min(1_000_000, Math.max(0, Math.round(Number(raw.cap) || 0)))
    const note = text(raw.note, 160)
    const until = isoDate(raw.until)
    const source = safeUrl(raw.source)
    const checkedAt = isoDate(raw.checkedAt)
    return {
        ...card,
        ...(bonusRate ? { bonusRate } : {}), ...(note ? { note } : {}), ...(cap ? { cap } : {}),
        ...(until ? { until } : {}), ...(source ? { source } : {}), ...(checkedAt ? { checkedAt } : {}),
    }
}

export const cleanCards = (raw: unknown): MyCard[] =>
    (Array.isArray(raw) ? raw : []).map(cleanCard).filter((c): c is MyCard => !!c).slice(0, MAX_CARDS)

const round2 = (n: number) => Math.round(n * 100) / 100
/** 扣掉手續費後實拿 % */
export const netRate = (c: MyCard, bonus = false) => round2((bonus && c.bonusRate ? c.bonusRate : c.rate) - c.fee)
/** 上限算的是哪一段的 % */
export const capRate = (c: MyCard) => round2(c.bonusRate ? Math.max(0, c.bonusRate - c.rate) : c.rate)
/** 活動在這天之前就結束了 */
export const isExpired = (c: { until?: string }, date: string) => !!c.until && !!date && c.until < date

/** 主刷順序：還在活動期間的先，再比一般海外消費實拿多少 */
export const rankCards = (cards: MyCard[], tripEnd: string): MyCard[] =>
    [...cards].sort((a, b) => Number(isExpired(a, tripEnd)) - Number(isExpired(b, tripEnd)) || netRate(b) - netRate(a))

export interface Cashback { spend: number; reward: number; fee: number; net: number; capped: boolean }

/**
 * 每張卡這趟的回饋（台幣）。只算外幣消費；上限當成整趟共用一期。
 * 行程沒有台幣匯率時算不出來，回傳空的。
 */
export function cashbackByCard(expenses: Expense[], cards: MyCard[], currencies: Record<string, Currency>): Record<string, Cashback> {
    const out: Record<string, Cashback> = {}
    if (!currencies.TWD) return out
    for (const c of cards) {
        let spend = 0
        let general = 0
        let extra = 0
        for (const e of expenses) {
            if (e.card !== c.id || e.kind === 'settlement' || e.currency === 'TWD') continue
            const twd = convertAmount(Number(e.amount) || 0, e.currency, 'TWD', currencies)
            spend += twd
            general += twd * c.rate / 100
            if (e.cardBonus && c.bonusRate) extra += twd * (c.bonusRate - c.rate) / 100
        }
        if (!spend) continue
        const limited = c.bonusRate ? extra : general
        const reward = general + extra - (c.cap ? Math.max(0, limited - c.cap) : 0)
        const fee = spend * c.fee / 100
        out[c.id] = { spend, reward, fee, net: reward - fee, capped: !!c.cap && limited >= c.cap }
    }
    return out
}

export function sumCashback(map: Record<string, Cashback>): Cashback | null {
    const all = Object.values(map)
    if (!all.length) return null
    return all.reduce((s, c) => ({ spend: s.spend + c.spend, reward: s.reward + c.reward, fee: s.fee + c.fee, net: s.net + c.net, capped: s.capped || c.capped }))
}
