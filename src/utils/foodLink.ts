/**
 * 餐廳連結：日本用 Tabelog（日本人自己看的評分最準），其他國家用官網。
 *
 * AI 很會編 Tabelog 店家網址（格式對、號碼是假的，點進去是別家店），
 * 所以日本的餐廳一律用「Tabelog 搜尋店名」的連結：一定打得開，第一筆通常就是那家店。
 * 使用者自己貼的 Tabelog 網址不受影響。
 */
import { webUrl } from './discounts'

/** 這趟是不是去日本：目的地是日本，或幣別是日圓 */
export function isJapanTrip(opts: { destId?: string; country?: string; currency?: string; place?: string }): boolean {
    if (opts.destId === 'jp') return true
    if (opts.currency === 'JPY') return true
    return /日本|japan/i.test(`${opts.country || ''} ${opts.place || ''}`)
}

/** Tabelog 用店名搜尋的網址：sw 是「店名」搜尋（sk 會被忽略，列出全國所有店） */
export function tabelogSearchUrl(name: string): string {
    const q = name.trim()
    return q ? `https://tabelog.com/rstLst/?vs=1&sw=${encodeURIComponent(q)}` : ''
}

export function isTabelogUrl(u?: string): boolean {
    return !!u && /^https?:\/\/([a-z0-9-]+\.)*tabelog\.com\//i.test(u)
}

/** AI 給的店名常是「一蘭 拉麵（一蘭 天神西通り店）」：優先取括號裡的原文，再去掉多餘符號 */
export function searchNameOf(title: string, localName?: string): string {
    const local = (localName || '').trim()
    if (local) return local.slice(0, 60)
    const m = /[（(]([^（）()]+)[）)]\s*$/.exec(title)
    const inside = m?.[1]?.trim()
    // 括號裡有日文假名或漢字原文就用它，不然用整個標題
    if (inside && /[぀-ヿ一-鿿]/.test(inside)) return inside.slice(0, 60)
    return title.replace(/[（(][^（）()]*[）)]/g, '').trim().slice(0, 60) || title.slice(0, 60)
}

/**
 * AI 排出來的餐廳要放什麼連結。
 * - 日本：Tabelog 搜尋（不採用 AI 給的店家網址，怕是編的）
 * - 其他國家：AI 給的官網（已經過網址格式檢查），沒有就不放
 */
export function foodLinkFor(opts: { japan: boolean; title: string; localName?: string; aiLink?: string }): string {
    if (opts.japan) return tabelogSearchUrl(searchNameOf(opts.title, opts.localName))
    return opts.aiLink && !isTabelogUrl(opts.aiLink) ? opts.aiLink : ''
}

/** 卡片上連結按鈕的文字 */
export function foodLinkLabel(link: string): string {
    return isTabelogUrl(link) ? 'Tabelog' : '官網'
}

/** 行程一站的連結按鈕：餐廳是 Tabelog／官網、購物是店家官網，其他就叫「連結」 */
export function placeLink(ev: { category?: string; link?: string }): { label: string; icon: string } | null {
    if (!webUrl(ev.link)) return null
    if (ev.category === 'food') return { label: foodLinkLabel(ev.link!), icon: 'fa-solid fa-utensils' }
    if (ev.category === 'shop') return { label: '官網', icon: 'fa-solid fa-store' }
    return { label: '連結', icon: 'fa-solid fa-link' }
}
