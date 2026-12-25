/**
 * 匯率自動更新的規則（純函式）。內部以日圓為基準：1 JPY = rate。
 * - 出發前每天更新；出發當天起固定，帳才不會一直跳
 * - 自己填過的、已經結算的，都不自動改
 */
import type { Currency } from '../stores/types'
import type { TripPhase } from './today'

type Currencies = Record<string, Currency>
/** 建立行程時的預設台幣匯率；沒有日期、又不是這個數字，就是以前自己改過的 */
export const DEFAULT_TWD = 0.22

export const isManualRate = (c: Currencies) => !!c.TWD && (c.TWD.manual === true || (!c.TWD.at && c.TWD.rate !== DEFAULT_TWD))
/** 最近一次自動更新是哪一天的匯率；自己填的或沒更新過是空字串 */
export const rateDate = (c: Currencies) => (isManualRate(c) ? '' : Object.values(c).map(x => x.at || '').sort().pop() || '')

export function shouldAutoUpdate(o: { currencies: Currencies; phase: TripPhase['phase']; settled: boolean; expenses: number }): boolean {
    if (o.settled || isManualRate(o.currencies)) return false
    if (o.phase === 'before' || o.phase === 'empty') return true
    // 出發後才第一次用到，而且還沒記帳：改了也不會動到任何數字
    return o.phase === 'during' && !rateDate(o.currencies) && !o.expenses
}

/** 換上新匯率；沒有任何變化時回傳 null，免得每台裝置都重存一次 */
export function withRates(c: Currencies, date: string, rates: Record<string, number>): Currencies | null {
    let changed = false
    const out: Currencies = {}
    for (const [code, cur] of Object.entries(c)) {
        const rate = rates[code]
        if (code === 'JPY' || !(rate > 0) || (cur.at === date && cur.rate === rate && !cur.manual)) { out[code] = cur; continue }
        const { manual: _m, ...rest } = cur
        out[code] = { ...rest, rate, at: date }
        changed = true
    }
    return changed ? out : null
}
