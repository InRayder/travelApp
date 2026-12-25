/**
 * 日本退稅（2026-11-01 起的新制）：買的時候先付含稅價，出境時海關確認後才退。
 * 規則來源：觀光廳 https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00021.html
 */
import type { Day, Expense } from '../stores/types'
import { dayIsoDate } from './today'

/** 同一家店、同一天、未稅買滿這個金額才能退 */
export const MIN_BEFORE_TAX = 5000
/** 購買後幾天內要在出境時給海關確認 */
export const REFUND_DAYS = 90

/** 我對一張收據的辦理進度；存在自己的帳號，旅伴看不到（services/refunds.ts） */
export interface RefundMark {
    /** 海關確認的日期 */
    ok?: string
    /** 實際收到的金額（日圓） */
    got?: number
    /** 有拆開用掉或吃掉：要找海關窗口 */
    used?: boolean
    at: string
}
export type RefundMarks = Record<string, RefundMark>

export interface RefundRow {
    exp: Expense
    /** 這筆消費稅大約多少（含稅價推回去），不是實拿金額 */
    tax: number
    /** 同一家店同一天沒買滿，可能不能退 */
    short: boolean
    /** 購買日 YYYY-MM-DD */
    iso: string
    mark: RefundMark | null
}
export interface RefundPerson { who: string; rows: RefundRow[]; tax: number; got: number; todo: number; waiting: number; done: number }

/** 飲食品稅率 8%，其他 10%（酒類是 10%，分不出來，所以只當大約）。用整數算，免得小數誤差少 1 圓 */
const rateOf = (e: Pick<Expense, 'category'>) => (e.category === 'food' ? 8 : 10)
export const taxIn = (e: Pick<Expense, 'amount' | 'category'>) => Math.floor((Number(e.amount) || 0) * rateOf(e) / (100 + rateOf(e)))
const beforeTax = (e: Pick<Expense, 'amount' | 'category'>) => (Number(e.amount) || 0) * 100 / (100 + rateOf(e))

const storeKey = (e: Expense) => `${e.refund?.by}|${e.date}|${e.title.trim().toLowerCase()}`

/** 記帳的「M/D」→ YYYY-MM-DD；不在行程裡就是空字串 */
export function expenseIso(date: string, days: Day[], startDate: string): string {
    const i = date ? days.findIndex(d => d.dateStr.split(' ')[0] === date) : -1
    return i >= 0 && startDate ? dayIsoDate(startDate, i) : ''
}
export const refundDeadline = (iso: string) => (iso ? dayIsoDate(iso, REFUND_DAYS) : '')

export const isRefund = (e: Expense) => !!e.refund?.by && e.currency === 'JPY' && e.kind !== 'settlement'

/** 這一筆連同同一家店同一天的其他收據，有沒有買滿 */
export function underMinimum(e: Expense, all: Expense[]): boolean {
    const key = storeKey(e)
    const others = all.filter(x => isRefund(x) && x.id !== e.id && storeKey(x) === key)
    return [e, ...others].reduce((n, x) => n + beforeTax(x), 0) < MIN_BEFORE_TAX
}

export function refundPeople(expenses: Expense[], marks: RefundMarks, days: Day[], startDate: string): RefundPerson[] {
    const map = new Map<string, RefundRow[]>()
    for (const exp of expenses) {
        if (!isRefund(exp)) continue
        const mark = marks[exp.id]
        const row = { exp, tax: taxIn(exp), short: underMinimum(exp, expenses), iso: expenseIso(exp.date, days, startDate), mark: mark || null }
        map.set(exp.refund!.by, [...(map.get(exp.refund!.by) || []), row])
    }
    return [...map].map(([who, rows]) => ({
        who,
        rows: rows.sort((a, b) => a.iso.localeCompare(b.iso)),
        tax: rows.filter(r => !r.short).reduce((n, r) => n + r.tax, 0),
        got: rows.reduce((n, r) => n + (r.mark?.got || 0), 0),
        todo: rows.filter(r => !r.mark?.ok && r.mark?.got == null).length,
        waiting: rows.filter(r => r.mark?.ok && r.mark.got == null).length,
        done: rows.filter(r => r.mark?.got != null).length,
    }))
}

/** 兩台裝置的進度合併：同一張收據留比較晚改的 */
export function mergeMarks(a: RefundMarks, b: RefundMarks): RefundMarks {
    const out = { ...a }
    for (const [id, m] of Object.entries(b)) if (!out[id] || m.at > out[id].at) out[id] = m
    return out
}
