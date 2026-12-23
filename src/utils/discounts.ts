import type { EventDiscount } from '../stores/types'
import { isoDate } from './cards'

/** 優惠連結：自己填的可能是 http，其他協定（例如 javascript:）不給點 */
export function webUrl(v: unknown): string {
    try {
        const u = new URL(String(v ?? '').trim())
        return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''
    } catch {
        return ''
    }
}

/** 整理一筆優惠，拿掉空白欄位；沒有名稱就不要 */
export function cleanDiscount(d: Partial<EventDiscount>): EventDiscount | null {
    const t = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
    const name = t(d.name, 80)
    if (!name) return null
    const terms = t(d.terms, 200)
    const code = t(d.code, 40)
    const until = isoDate(d.until)
    const checkedAt = isoDate(d.checkedAt)
    return { name, url: t(d.url, 500), ...(terms ? { terms } : {}), ...(code ? { code } : {}), ...(until ? { until } : {}), ...(d.official ? { official: true } : {}), ...(checkedAt ? { checkedAt } : {}) }
}
