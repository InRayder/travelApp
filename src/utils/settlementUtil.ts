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
export function calculateSettlement(expenses: Expense[], travelers: string[]): SettlementResult {
    const balances: Record<string, number> = {}
    travelers.forEach(p => balances[p] = 0)

    expenses.forEach(e => {
        // Payer paid (+)
        if (!(e.payer in balances)) balances[e.payer] = 0
        balances[e.payer] += e.amount

        // Split logic
        if (e.splitMethod === 'average') {
            const involved = e.involved || []
            if (involved.length > 0) {
                const perPerson = e.amount / involved.length
                involved.forEach(p => {
                    if (!(p in balances)) balances[p] = 0
                    balances[p] -= perPerson
                })
            }
        } else {
            for (const [person, amount] of Object.entries(e.customShares || {})) {
                if (!(person in balances)) balances[person] = 0
                balances[person] -= amount
            }
        }
    })

    // Calculate transfers
    const debtors: { person: string, amount: number }[] = []
    const creditors: { person: string, amount: number }[] = []
    for (const [person, amount] of Object.entries(balances)) {
        if (amount < -1) debtors.push({ person, amount })
        else if (amount > 1) creditors.push({ person, amount })
    }

    debtors.sort((a, b) => a.amount - b.amount)
    creditors.sort((a, b) => b.amount - a.amount)

    const transfers: SettlementTransfer[] = []
    let i = 0, j = 0
    while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i]
        const creditor = creditors[j]
        const amount = Math.min(Math.abs(debtor.amount), creditor.amount)

        transfers.push({ from: debtor.person, to: creditor.person, amount: Math.round(amount) })

        debtor.amount += amount
        creditor.amount -= amount

        if (Math.abs(debtor.amount) < 1) i++
        if (creditor.amount < 1) j++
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
