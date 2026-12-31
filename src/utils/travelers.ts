import type { Expense, PaymentAccount } from '../stores/types'

/**
 * 旅伴用固定的 ID 對應：travelers 是 ID 清單，travelerNames 是 ID → 顯示名稱。
 * 記帳（付款人、分攤對象、自訂金額）、代填收款帳號、帳號綁定都記 ID，改名只改 travelerNames。
 *
 * 舊資料沒有 travelerNames：travelers 是名字清單，其他地方也記名字。
 * 這時把名字直接當成 ID 用（nameOf 找不到就顯示 ID 本身），畫面照常；
 * 有權限的人打開時再用 migrateTravelers 換成真正的 ID。
 */
export interface TravelerRef { id: string; name: string }

/** 由舊名字算出固定的 ID：不同裝置同時轉換也會得到一樣的結果 */
export function travelerIdFor(name: string): string {
    let h = 0x811c9dc5
    for (const ch of name) {
        h ^= ch.codePointAt(0)!
        h = Math.imul(h, 0x01000193) >>> 0
    }
    return 't' + h.toString(16).padStart(8, '0')
}

export function newTravelerId(taken: string[] = []): string {
    for (;;) {
        const id = 't' + Math.random().toString(16).slice(2, 10).padEnd(8, '0')
        if (!taken.includes(id)) return id
    }
}

export const isLegacyTravelers = (names?: Record<string, string> | null) => !names || Object.keys(names).length === 0

export function travelerList(travelers: string[], names?: Record<string, string> | null): TravelerRef[] {
    return travelers.map(id => ({ id, name: names?.[id] ?? id }))
}

/** 開新行程時，名單第一位的預設名字 */
export const DEFAULT_SELF = '我'

/**
 * 名單上還叫「我」的那位指的是擁有者。別人已經認領、或擁有者選了別位，就不算（回傳空字串）。
 * 旅伴看到「我」會以為是自己，所以要知道是誰。
 */
export function ownerSelfId(list: TravelerRef[], members: { role: string; traveler: string }[]): string {
    const id = list.find(t => t.name === DEFAULT_SELF)?.id || ''
    const owner = members.find(m => m.role === 'owner')
    if (!id || !owner || (owner.traveler && owner.traveler !== id)) return ''
    return members.some(m => m !== owner && m.traveler === id) ? '' : id
}

/** 某個值（ID 或舊資料的名字）對應到哪位旅伴的 ID；都對不上就原樣回傳 */
export function resolveTravelerId(value: string, travelers: string[], names?: Record<string, string> | null): string {
    if (!value || travelers.includes(value)) return value
    if (names) {
        const byName = travelers.find(id => names[id] === value)
        if (byName) return byName
    }
    const hashed = travelerIdFor(value)
    return travelers.includes(hashed) ? hashed : value
}

export interface TravelerData {
    travelers: string[]
    travelerNames?: Record<string, string>
    expenses: Expense[]
    paymentAccounts?: Record<string, PaymentAccount | PaymentAccount[]>
}

/** 這筆記帳有沒有用到這位旅伴（付款、分攤、退稅護照）；分攤 0 元不算 */
export function usesTraveler(e: Expense, id: string): boolean {
    return e.payer === id || e.refund?.by === id
        || (e.splitMethod === 'average' && !!e.involved?.includes(id))
        || (e.splitMethod !== 'average' && !!Number(e.customShares?.[id]))
        || (e.splitMethod !== 'custom' && !e.involved?.length && !!e.split?.includes(id))
}

/** 把記帳裡的旅伴值全部換成 ID（舊名字、別台舊版 App 寫進來的名字都會對應回去） */
function mapExpenses(expenses: Expense[], to: (v: string) => string): { expenses: Expense[]; changed: boolean } {
    let changed = false
    const out = expenses.map(e => {
        const payer = to(e.payer)
        const split = (e.split || []).map(to)
        const involved = e.involved?.map(to)
        const shares = e.customShares ? Object.fromEntries(Object.entries(e.customShares).map(([k, v]) => [to(k), v])) : undefined
        const by = e.refund && to(e.refund.by)
        const same = payer === e.payer && by === e.refund?.by && split.every((v, i) => v === e.split?.[i])
            && (!involved || involved.every((v, i) => v === e.involved![i]))
            && (!shares || Object.keys(shares).every((k, i) => k === Object.keys(e.customShares!)[i]))
        if (same) return e
        changed = true
        const next: Expense = { ...e, payer, split }
        if (involved) next.involved = involved
        if (by) next.refund = { by }
        if (shares) next.customShares = shares
        return next
    })
    return { expenses: changed ? out : expenses, changed }
}

/**
 * 舊格式（名字）轉成 ID 格式。已經是 ID 格式時只把殘留的名字對應回 ID。
 * changed 為 false 表示什麼都不用改。
 */
export function migrateTravelers(data: TravelerData): TravelerData & { changed: boolean } {
    let travelers = data.travelers
    let names = data.travelerNames || {}
    let changed = false
    if (isLegacyTravelers(data.travelerNames) && travelers.length) {
        names = {}
        const ids: string[] = []
        for (const name of travelers) {
            let id = travelerIdFor(name)
            while (ids.includes(id)) id = travelerIdFor(id + name)
            ids.push(id)
            names[id] = name
        }
        travelers = ids
        changed = true
    }
    const to = (v: string) => resolveTravelerId(v, travelers, names)
    const exp = mapExpenses(data.expenses, to)
    let paymentAccounts = data.paymentAccounts
    if (paymentAccounts && Object.keys(paymentAccounts).some(k => to(k) !== k)) {
        paymentAccounts = Object.fromEntries(Object.entries(paymentAccounts).map(([k, v]) => [to(k), v]))
        changed = true
    }
    return { travelers, travelerNames: names, expenses: exp.expenses, paymentAccounts, changed: changed || exp.changed }
}
