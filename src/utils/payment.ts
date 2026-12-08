import type { PaymentAccount } from '../stores/types'

export const PAYMENT_KEYS = ['bank', 'account', 'payLink', 'note'] as const
const MAX_LEN: Record<(typeof PAYMENT_KEYS)[number], number> = { bank: 40, account: 40, payLink: 300, note: 80 }

/** 去掉空白欄位、限制長度；全空時回 null */
export function cleanPayment(a: PaymentAccount | null | undefined): PaymentAccount | null {
    if (!a || typeof a !== 'object') return null
    const out: PaymentAccount = {}
    for (const k of PAYMENT_KEYS) {
        const v = typeof a[k] === 'string' ? a[k]!.trim().slice(0, MAX_LEN[k]) : ''
        if (v) out[k] = v
    }
    return Object.keys(out).length ? out : null
}

export function samePayment(a: PaymentAccount | null | undefined, b: PaymentAccount | null | undefined) {
    const x = cleanPayment(a), y = cleanPayment(b)
    return PAYMENT_KEYS.every(k => (x?.[k] || '') === (y?.[k] || ''))
}

/** 每人最多幾組收款帳號 */
export const MAX_ACCOUNTS = 5

/** 單一帳號或帳號清單都整理成清單（舊資料是單一帳號），去掉空的，最多 MAX_ACCOUNTS 組 */
export function toAccountList(v: PaymentAccount | PaymentAccount[] | null | undefined): PaymentAccount[] {
    const raw = Array.isArray(v) ? v : v ? [v] : []
    return raw.map(cleanPayment).filter((a): a is PaymentAccount => !!a).slice(0, MAX_ACCOUNTS)
}

export function sameAccountList(a: PaymentAccount[] | null | undefined, b: PaymentAccount[] | null | undefined) {
    const x = toAccountList(a), y = toAccountList(b)
    return x.length === y.length && x.every((acc, i) => samePayment(acc, y[i]))
}

/** 抓銀行欄的 3 位數代碼（例如「822 中國信託」→ 822） */
export function bankCode(bank?: string): string {
    const m = (bank || '').match(/(?:^|\D)(\d{3})(?:\D|$)/)
    return m ? m[1] : ''
}

/**
 * 轉帳時預設用哪一組收款帳號：收款人有跟付款人同一家銀行的帳號就用那組（同行轉帳通常免手續費），
 * 否則用第一組。回傳索引與是否同銀行。
 */
export function pickAccount(to: PaymentAccount[], from: PaymentAccount[]): { index: number; sameBank: boolean } {
    const mine = new Set(from.map(a => bankCode(a.bank)).filter(Boolean))
    const i = to.findIndex(a => mine.has(bankCode(a.bank)))
    return i >= 0 ? { index: i, sameBank: true } : { index: 0, sameBank: false }
}

/** 帳號選擇鈕上的短標籤：銀行＋帳號後 4 碼 */
export function accountLabel(a: PaymentAccount): string {
    const tail = (a.account || '').replace(/\D/g, '').slice(-4)
    return [a.bank, tail && `…${tail}`].filter(Boolean).join(' ') || (a.payLink ? '付款連結' : '帳號')
}
