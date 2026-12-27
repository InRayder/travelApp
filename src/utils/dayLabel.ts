/** 手機日期列的字 */
import type { Day } from '../stores/types'
import type { DayLabel } from './quickPrefs'
import { nearestCity } from './passport'

const WEEK: Record<string, string> = { sun: '日', mon: '一', tue: '二', wed: '三', thu: '四', fri: '五', sat: '六' }
/** 「1/5 (二)」「1/5 (Tue)」拆成日期和星期 */
export function splitDate(dateStr: string): { md: string; w: string } {
    const m = /^(\S+)\s*[（(](?:週)?([^）)]+)[）)]/.exec(dateStr || '')
    return m ? { md: m[1], w: WEEK[m[2].slice(0, 3).toLowerCase()] || m[2] } : { md: dateStr || '', w: '' }
}
/** 「1/5（二）」 */
export function dateText(dateStr: string): string {
    const { md, w } = splitDate(dateStr)
    return w ? `${md}（${w}）` : md
}

/** 上面大字、下面小字 */
export function dayText(dateStr: string, index: number, label: DayLabel): [string, string] {
    const { md, w } = splitDate(dateStr), week = w && `週${w}`
    if (label === 'date' && md) return [md, week]
    return [`Day ${index + 1}`, label === 'both' ? `${md} ${w}`.trim() : week]
}

/** 這天主要去哪個城市（最多兩個）；看不出來是空字串 */
export function dayArea(day: Day | undefined): string {
    const votes = new Map<string, number>()
    for (const e of day?.events || []) {
        if (e.lat == null || e.lng == null || e.category === 'flight' || e.category === 'transport' || e.category === 'stay') continue
        const name = nearestCity({ lat: e.lat, lng: e.lng })?.name
        if (name) votes.set(name, (votes.get(name) || 0) + 1)
    }
    return [...votes].sort((a, b) => b[1] - a[1]).slice(0, 2).map(v => v[0]).join('、')
}
