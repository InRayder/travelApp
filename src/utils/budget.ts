/**
 * 行前預算（P6）：整趟總預算＋各類別預算，記帳頁顯示「已花／剩餘」，超支提示。
 * 預算存在行程設定 settings.budget，金額以 budget.currency 計（設定當下的預設幣別），
 * 顯示時換算成目前的預設幣別。
 */
import type { Currency, Day, Expense, TransportPass, TripBudget } from '../stores/types'
import { convertAmount } from './eventForm'
import { adoptedPassCost } from './passCalc'
import { expensesInCurrency, spendingOnly } from './settlementUtil'

export interface BudgetLine {
    id: string
    budget: number
    spent: number
    remaining: number
    pct: number
    over: boolean
    /** 用了 85% 以上還沒超過 */
    near: boolean
}

export interface BudgetStatus {
    total: BudgetLine | null
    categories: BudgetLine[]
}

const line = (id: string, budget: number, spent: number): BudgetLine => ({
    id,
    budget,
    spent,
    remaining: budget - spent,
    pct: budget > 0 ? Math.round((spent / budget) * 100) : 0,
    over: spent > budget,
    near: spent <= budget && spent >= budget * 0.85,
})

export function hasBudget(b?: TripBudget | null): boolean {
    return !!b && ((b.total || 0) > 0 || Object.values(b.categories || {}).some(v => v > 0))
}

export function budgetStatus(b: TripBudget | null | undefined, expenses: Expense[], base: string, currencies: Record<string, Currency>): BudgetStatus {
    if (!b || !hasBudget(b)) return { total: null, categories: [] }
    const conv = (n: number) => (b.currency && b.currency !== base ? convertAmount(n, b.currency, base, currencies) : n)
    const spent = spendingOnly(expensesInCurrency(expenses, base, currencies))
    const byCat: Record<string, number> = {}
    let all = 0
    for (const e of spent) {
        byCat[e.category] = (byCat[e.category] || 0) + (e.amount || 0)
        all += e.amount || 0
    }
    const catBudgets = Object.entries(b.categories || {}).filter(([, v]) => v > 0)
    const sumCats = catBudgets.reduce((s, [, v]) => s + v, 0)
    const totalBudget = (b.total || 0) > 0 ? b.total! : sumCats
    return {
        total: totalBudget > 0 ? line('total', conv(totalBudget), all) : null,
        categories: catBudgets.map(([id, v]) => line(id, conv(v), byCat[id] || 0)),
    }
}

/**
 * 用行程上每一站的預估費用（每人）× 人數，給各類別一個建議值。
 * 交通另外加上「怎麼到這裡」填的車資和用到的票券（票券包含的段車資是 0，不會重複算）。
 */
export function suggestFromItinerary(days: Day[], people: number, base: string, currencies: Record<string, Currency>, passes: TransportPass[] = []): Record<string, number> {
    const out: Record<string, number> = {}
    const n = Math.max(1, people)
    const add = (id: string, cost: number, currency?: string) => {
        if (cost <= 0) return
        out[id] = (out[id] || 0) + (currency && currency !== base ? convertAmount(cost, currency, base, currencies) : cost) * n
    }
    for (const d of days) {
        for (const e of d.events || []) {
            add(e.category, Number(e.cost) || 0, e.currency)
            // 「交通」「航班」的站，費用本來就包含各段車資
            if (e.category !== 'transport' && e.category !== 'flight') add('transport', (e.transports || []).reduce((s, t) => s + (Number(t.cost) || 0), 0), e.currency)
        }
    }
    add('transport', adoptedPassCost(passes, days, base, currencies))
    for (const k of Object.keys(out)) out[k] = Math.ceil(out[k] / 100) * 100
    return out
}

/** 新增一筆後，這筆的類別或總預算是不是剛好超過（給提示用） */
export function crossedBudget(before: BudgetStatus, after: BudgetStatus, category: string): { id: string; over: number } | null {
    const was = (id: string, s: BudgetStatus) => (id === 'total' ? s.total : s.categories.find(c => c.id === id))
    for (const id of [category, 'total']) {
        const a = was(id, after)
        const b = was(id, before)
        if (a?.over && !b?.over) return { id, over: a.spent - a.budget }
    }
    return null
}
