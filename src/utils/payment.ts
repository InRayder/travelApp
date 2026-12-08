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
