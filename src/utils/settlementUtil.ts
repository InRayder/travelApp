import type { Currency, Expense, PaymentAccount } from '../stores/types'
import { convertAmount } from './eventForm'

/**
 * 把每筆記帳（含自訂分攤金額）換算成同一個幣別，結算前一定要先換算，
 * 否則台幣和日圓的數字會直接相加。沒有標幣別的舊資料視為日圓。
 */
export function expensesInCurrency(expenses: Expense[], target: string, currencies: Record<string, Currency>): Expense[] {
    return expenses.map(e => {
        const from = e.currency || 'JPY'
        if (from === target) return e
        const conv = (n: number) => convertAmount(n, from, target, currencies)
        return {
            ...e,
            currency: target,
            amount: conv(e.amount),
            ...(e.customShares ? { customShares: Object.fromEntries(Object.entries(e.customShares).map(([k, v]) => [k, conv(v)])) } : {}),
        }
    })
}

/** 沒有小數的幣別；其他算到小數兩位 */
const NO_DECIMALS = ['JPY', 'TWD', 'KRW', 'VND']
export const moneyDecimals = (currency: string) => (NO_DECIMALS.includes(currency) ? 0 : 2)
export function roundMoney(n: number, currency: string): number {
    const unit = 10 ** moneyDecimals(currency)
    return Math.round((Number(n) || 0) * unit) / unit
}
/** 金額文字（不含符號）：1,200、12.50 */
export function moneyText(n: number, currency: string): string {
    const v = roundMoney(n, currency) || 0
    const d = Number.isInteger(v) ? 0 : 2
    return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }

/**
 * 一筆支出每個人要負擔多少，加起來一定等於總金額。
 * 舊資料或匯入的檔案沒寫分給誰、或分攤加起來不夠時，差額算付款人自己的；
 * 不然付款人會多出一筆沒有人欠他的錢，別人的還款就會轉錯人。
 */
function sharesOf(e: Expense): Record<string, number> {
    const amount = num(e.amount)
    const custom = Object.entries(e.customShares || {}).map(([p, v]) => [p, num(v)] as const).filter(([, v]) => v !== 0)
    if (e.splitMethod !== 'average' && custom.length) {
        const out: Record<string, number> = Object.fromEntries(custom)
        out[e.payer] = (out[e.payer] || 0) + amount - custom.reduce((s, [, v]) => s + v, 0)
        return out
    }
    const named = e.involved?.length ? e.involved : e.splitMethod !== 'custom' && e.split?.length ? e.split : [e.payer]
    const people = [...new Set(named)]
    return Object.fromEntries(people.map(p => [p, amount / people.length]))
}

export interface SettlementTransfer {
    from: string
    to: string
    amount: number
}

export interface SettlementResult {
    balances: Record<string, number>
    transfers: SettlementTransfer[]
}

/**
 * 依照支出紀錄與旅伴名單計算每人餘額，並算出最少轉帳次數的結算建議。
 * 由 AccountingView.vue 與 BookletView.vue 共用。
 */
export function calculateSettlement(expenses: Expense[], travelers: string[], currency = 'JPY'): SettlementResult {
    const balances: Record<string, number> = {}
    travelers.forEach(p => balances[p] = 0)

    expenses.forEach(e => {
        if (!e.payer) return
        balances[e.payer] = (balances[e.payer] || 0) + num(e.amount)
        for (const [person, share] of Object.entries(sharesOf(e))) balances[person] = (balances[person] || 0) - share
    })

    // 轉帳用最小單位的整數算：先各自捨去，差的幾塊補給尾數最大的人，加起來剛好是 0，才不會多轉或少轉
    const unit = 10 ** moneyDecimals(currency)
    const whole = Object.entries(balances).map(([person, b]) => {
        const v = Number((b * unit).toFixed(6))
        return { person, amount: Math.floor(v), rest: v - Math.floor(v) }
    })
    const short = -whole.reduce((s, w) => s + w.amount, 0)
    ;[...whole].sort((a, b) => b.rest - a.rest).slice(0, Math.max(0, short)).forEach(w => { w.amount++ })

    const debtors = whole.filter(w => w.amount < 0)
    const creditors = whole.filter(w => w.amount > 0)

    debtors.sort((a, b) => a.amount - b.amount)
    creditors.sort((a, b) => b.amount - a.amount)

    const transfers: SettlementTransfer[] = []
    let i = 0, j = 0
    while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i]
        const creditor = creditors[j]
        const amount = Math.min(-debtor.amount, creditor.amount)

        // 差 1 塊（或 1 分）以內是除不盡的尾數，不用特地轉
        if (amount > 1) transfers.push({ from: debtor.person, to: creditor.person, amount: amount / unit })

        debtor.amount += amount
        creditor.amount -= amount
        if (!debtor.amount) i++
        if (!creditor.amount) j++
    }

    return { balances, transfers }
}

/** 結算時的還款紀錄（A 已轉帳給 B），不算進花費統計 */
export function isSettlement(e: Pick<Expense, 'kind' | 'category'>): boolean {
    return e.kind === 'settlement' || e.category === 'settlement'
}

/** 只留真正的花費（統計、預算、分類用） */
export function spendingOnly<T extends Pick<Expense, 'kind' | 'category'>>(expenses: T[]): T[] {
    return expenses.filter(e => !isSettlement(e))
}

/**
 * 把一筆「A 轉帳給 B」記成記帳：A 付款、全部算在 B 身上，
 * 這樣 calculateSettlement 不用改就會把兩人的差額抵銷。
 */
export function buildSettlementExpense(t: SettlementTransfer, currency: string, date: string, nameOf: (id: string) => string = (x) => x): Expense {
    return {
        id: crypto.randomUUID(),
        title: `${nameOf(t.from)} 轉帳給 ${nameOf(t.to)}`,
        amount: t.amount,
        currency,
        category: 'settlement',
        kind: 'settlement',
        date,
        payer: t.from,
        split: [t.to],
        splitMethod: 'custom',
        customShares: { [t.to]: t.amount },
    }
}

/** 轉帳時要給對方看的文字：帳號、金額 */
export function transferText(t: SettlementTransfer, amountText: string, acc?: PaymentAccount, nameOf: (id: string) => string = (x) => x): string {
    const lines = [`${nameOf(t.from)} → ${nameOf(t.to)}：${amountText}`]
    if (acc?.bank) lines.push(`銀行：${acc.bank}`)
    if (acc?.account) lines.push(`帳號：${acc.account}`)
    if (acc?.note) lines.push(acc.note)
    return lines.join('\n')
}
