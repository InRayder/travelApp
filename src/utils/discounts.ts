import type { EventDiscount } from '../stores/types'
import { isoDate } from './cards'

/** 可以點的網址：自己填的可能是 http，或只打了 example.com；其他協定（例如 javascript:）不給點 */
export function webUrl(v: unknown): string {
    const raw = String(v ?? '').trim()
    try {
        const u = new URL(/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(raw) ? `https://${raw}` : raw)
        return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''
    } catch {
        return ''
    }
}

/** 點開看大圖的照片網址：雲端的、這台裝置的、App 內附的範例 */
export const photoUrl = (v: string): string | undefined => /^(https?:\/\/|blob:|data:image\/|\/(?!\/))/i.test(v) ? v : undefined

/** 整理一筆優惠，拿掉空白欄位；沒有名稱就不要 */
export function cleanDiscount(d: Partial<EventDiscount>): EventDiscount | null {
    const t = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
    const name = t(d.name, 80)
    if (!name) return null
    const terms = t(d.terms, 200)
    const code = t(d.code, 40)
    const until = isoDate(d.until)
    const checkedAt = isoDate(d.checkedAt)
    return { name, url: t(d.url, 500), ...(terms ? { terms } : {}), ...(code ? { code } : {}), ...(until ? { until } : {}), ...(checkedAt ? { checkedAt } : {}) }
}
