/**
 * 五步規劃的計算：每天能玩多久、分天、接時間、公休與關門提醒、完成度。
 * 全部在手機上算，不連網路、不用 AI。時間一律用「當天第幾分鐘」。
 */
import type { Event } from '../stores/types'
import type { SpotCity } from '../data/spots'
import { distanceKm } from '../services/tripCheck'
import { dayIsoDate } from './today'
import { stringifyTime } from './time'

/** 1 想去、2 一定要 */
export type Want = 1 | 2
export type Pace = 0 | 1 | 2
export interface Point { lat: number; lng: number }

export interface PlanStop {
    id: string
    name: string
    /** 當地文字 */
    local?: string
    lat?: number
    lng?: number
    /** 哪一帶：同一帶會排在同一天 */
    area: string
    min: number
    category: Extract<Event['category'], 'fun' | 'food' | 'shop'>
    closed?: number[]
    open?: number
    close?: number
    eat?: boolean
    allDay?: boolean
    note?: string
    /** 約好的時間（貼清單時寫了幾點） */
    at?: number
    cost?: number
    /** Google 地圖上的那一頁（匯入清單時帶進來） */
    mapUrl?: string
}

export interface PlanInput {
    startDate: string
    days: number
    /** 抵達、起飛的時間；null 是還沒訂 */
    arr: number | null
    dep: number | null
    home: Point | null
    pace: Pace
    picks: Record<string, Want>
    /** 自己選過的天；-1 是備案 */
    moved: Record<string, number>
    stay: Record<string, number>
    /** 自己排過的順序 */
    order: Record<number, string[]>
}

export interface PlanRow {
    /** 站的 id；吃飯是 lunch、dinner */
    id: string
    name: string
    start: number
    min: number
    meal?: 'lunch' | 'dinner'
    /** 怎麼過來 */
    travel: { mode: 'walk' | 'public' | 'unknown'; min: number } | null
    /** 有問題時的說明 */
    bad: string
}
export interface DayLine { rows: PlanRow[]; /** 幾點出門 */ from: number; end: number; gap: number }

export const DAY_START = 9 * 60
export const DAY_END = 20 * 60 + 30
/** 抵達後、起飛前不排景點的時間 */
export const AFTER_ARRIVAL = 60
export const BEFORE_FLIGHT = 150
/** 剩不到這麼久就不排 */
export const MIN_DAY = 120
export const LUNCH_MIN = 60
export const DINNER_MIN = 75
const NOON = 13 * 60
const DINNER_AT = 18 * 60
const DINNER_BY = 18 * 60 + 30
/** 離住宿這麼遠就算「遠的一帶」，盡量自己一天 */
const FAR_KM = 8
/** 補空檔時，離那天的站超過這麼遠就不硬塞 */
const DETOUR_KM = 15
const PACE_RATE = [.75, .9, 1.05]
export const MAX_PLAN_DAYS = 14

export const clock = (m: number) => stringifyTime(Math.min(m, 24 * 60 - 1)).replace(/^0/, '')
export const spanText = (m: number) => (m < 60 ? `${m} 分` : `${(m / 60).toFixed(1).replace('.0', '')} 小時`)
export const weekdayOf = (startDate: string, i: number) => new Date(`${dayIsoDate(startDate, i)}T00:00:00`).getDay()
export const dayText = (startDate: string, i: number) => {
    const d = dayIsoDate(startDate, i)
    return `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`
}
export const WEEK = '日一二三四五六'

/** 碰到年底年初：很多地方休息，要提醒 */
export function overNewYear(startDate: string, days: number): boolean {
    return Array.from({ length: days }, (_, i) => dayIsoDate(startDate, i).slice(5)).some(d => d >= '12-28' || d <= '01-04')
}

const hasPoint = (s?: Partial<Point> | null): s is Point => Number.isFinite(s?.lat) && Number.isFinite(s?.lng)

/** 用直線距離估交通時間；走得到的走路，其他當成搭車 */
export function travelOf(a: Partial<Point> | null, b: Partial<Point> | null): { mode: 'walk' | 'public' | 'unknown'; min: number } {
    if (!hasPoint(a) || !hasPoint(b)) return { mode: 'unknown', min: 30 }
    const km = distanceKm(a, b)!
    if (km < 1.3) return { mode: 'walk', min: Math.max(5, Math.round(km * 3) * 5) }
    return { mode: 'public', min: Math.round(Math.min(18 + km * 1.5, 40 + km * .4) / 5) * 5 }
}

/** 自己加的站算哪一帶：離已知景點 3 公里內就跟它同一帶，不然每 0.1 度一帶 */
export function areaFor(p: Partial<Point>, city?: SpotCity): string {
    if (!hasPoint(p)) return ''
    let best = '', km = 3
    for (const s of city?.spots || []) {
        const d = distanceKm(p, s)!
        if (d < km) { km = d; best = s.area }
    }
    return best || `@${p.lat.toFixed(1)},${p.lng.toFixed(1)}`
}

export interface PlanScore { id: 'booked' | 'days' | 'time' | 'travel' | 'meal' | 'tips'; got: number; full: number }

export function computePlan(all: PlanStop[], s: PlanInput) {
    const byId = new Map(all.map(x => [x.id, x]))
    const D = Array.from({ length: s.days }, (_, i) => i)
    const last = s.days - 1
    const stop = (id: string) => byId.get(id)!
    const stayOf = (id: string) => s.stay[id] || stop(id).min

    /** 這天幾點到幾點可以玩 */
    const win = (i: number): [number, number] => {
        const a = i === 0 && s.arr !== null ? Math.max(DAY_START, Math.min(DAY_END, s.arr + AFTER_ARRIVAL)) : DAY_START
        const b = i === last && s.dep !== null ? Math.min(DAY_END, s.dep - BEFORE_FLIGHT) : DAY_END
        return [a, Math.max(a, b)]
    }
    /** 幾點出門：第一站約得早，就提早到趕得上；抵達那天不能比下飛機還早 */
    const leave = (i: number, first?: string): number => {
        const a = win(i)[0], x = first ? stop(first) : undefined
        if (x?.at === undefined) return a
        const soonest = i === 0 && s.arr !== null ? s.arr + AFTER_ARRIVAL : 0
        return Math.min(a, Math.max(soonest, x.at - travelOf(s.home, x).min))
    }
    const open = (i: number) => { const [a, b] = win(i); return b - a >= MIN_DAY }
    /** 扣掉吃飯、照步調打折後，這天放得下幾分鐘 */
    const cap = (i: number) => {
        if (!open(i)) return 0
        const [a, b] = win(i)
        let c = b - a
        if (a < NOON && b > NOON) c -= LUNCH_MIN
        if (b > 19 * 60 && a < DINNER_AT) c -= DINNER_MIN
        return Math.max(0, c) * PACE_RATE[s.pace]
    }
    const shut = (id: string, i: number) => !!stop(id).closed?.includes(weekdayOf(s.startDate, i))

    /** 從住宿開始，每次去最近的下一站；晚上才開的排最後 */
    const near = (ids: string[]): string[] => {
        const late = (id: string) => (stop(id).open || 0) >= 17 * 60
        const rest = [...ids], out: string[] = []
        let p: Partial<Point> | null = s.home
        while (rest.length) {
            const d = (id: string) => (late(id) ? 1e4 : 0) + (hasPoint(p) && hasPoint(stop(id)) ? distanceKm(p, stop(id))! : 999)
            rest.sort((x, y) => d(x) - d(y))
            const id = rest.shift()!
            out.push(id)
            if (hasPoint(stop(id))) p = stop(id)
        }
        return out
    }
    /** 自動順序：約好時間的站照時間插進去 */
    const arrange = (i: number, ids: string[]): string[] => {
        const fixed = ids.filter(id => stop(id).at !== undefined).sort((a, b) => stop(a).at! - stop(b).at!)
        const free = near(ids.filter(id => stop(id).at === undefined))
        if (!fixed.length) return free
        const out: string[] = []
        let t = win(i)[0], p: Partial<Point> | null = s.home
        const put = (id: string) => { if (!out.length) t = leave(i, id); t = Math.max(t + travelOf(p, stop(id)).min, stop(id).at || 0) + stayOf(id); p = stop(id); out.push(id) }
        for (const id of free) {
            while (fixed.length && t + travelOf(p, stop(id)).min + stayOf(id) + travelOf(stop(id), stop(fixed[0])).min > stop(fixed[0]).at!) put(fixed.shift()!)
            put(id)
        }
        fixed.forEach(put)
        return out
    }
    /** 交通加停留，一共要多久 */
    const cost = (ids: string[]) => {
        if (!ids.length) return 0
        let t = 0, p: Partial<Point> | null = s.home
        for (const id of near(ids)) { t += travelOf(p, stop(id)).min + stayOf(id); p = stop(id) }
        return t + travelOf(p, s.home).min
    }

    /** 照順序把一天的時間接起來，留好吃飯 */
    const line = (i: number, ids: string[]): DayLine => {
        const [a, b] = win(i), rows: PlanRow[] = []
        if (!open(i) && !ids.length) return { rows, from: a, end: a, gap: 0 }
        const from = leave(i, ids[0])
        let t = from, p: Partial<Point> | null = s.home
        let lunch = a >= 14 * 60 || b < NOON, dinner = b < 19 * 60
        const eat = (meal: 'lunch' | 'dinner') => {
            const start = meal === 'dinner' ? Math.max(t, DINNER_AT) : Math.max(t, 11 * 60 + 30), min = meal === 'dinner' ? DINNER_MIN : LUNCH_MIN
            rows.push({ id: meal, name: meal === 'dinner' ? '晚餐' : '午餐', start, min, meal, travel: null, bad: '' })
            t = start + min
            if (meal === 'dinner') dinner = true
            else lunch = true
        }
        for (const id of ids) {
            const x = stop(id), stay = stayOf(id), travel = travelOf(p, x)
            // 飯前先看這站會不會玩過頭；約好時間的站先去，不能被吃飯擠掉
            const slack = x.at === undefined || t + travel.min + LUNCH_MIN <= x.at
            const due = Math.max(t + travel.min, x.at || 0, x.open || 0)
            if (!lunch && !(x.eat && due <= 14 * 60) && !x.allDay && slack && (due >= 14 * 60 || (t >= 650 && (t >= 680 || t + travel.min + stay > 850)))) eat('lunch')
            if (!dinner && !x.eat && t >= DINNER_BY && (x.at === undefined || t + travel.min + DINNER_MIN <= x.at)) eat('dinner')
            const arrive = t + travel.min
            const start = Math.max(arrive, x.at || 0, x.open || 0), end = start + stay
            const bad = shut(id, i) ? '這天公休'
                : x.at !== undefined && arrive > x.at + 10 ? `約 ${clock(x.at)}，會來不及`
                : x.close !== undefined && end > x.close ? `${clock(x.close)} 關門，會來不及`
                : end > b + 15 ? (i === last && s.dep !== null ? '會趕不上去機場' : '太晚了') : ''
            if (x.allDay || (x.eat && start >= 630 && start <= 14 * 60)) lunch = true
            if (x.eat && !x.allDay && start >= 17 * 60) dinner = true
            rows.push({ id, name: x.name, start, min: stay, travel, bad })
            t = end
            p = x
        }
        if (!lunch && b > NOON) eat('lunch')
        const end = t
        const gap = (dinner ? b : Math.min(b, DINNER_AT)) - end
        if (!dinner) { t += 20; eat('dinner') }
        return { rows, from, end, gap: Math.max(0, gap) }
    }
    const fits = (i: number, ids: string[]) => {
        if (line(i, arrange(i, ids)).rows.some(r => r.bad)) return false
        if (ids.some(id => stop(id).allDay)) return ids.length === 1 && win(i)[1] - win(i)[0] >= 600
        return cost(ids) <= cap(i)
    }

    // ---- 分天 ----
    const P = all.filter(x => s.picks[x.id]).map(x => x.id)
    const plan: string[][] = D.map(() => []), out: string[] = [], loose: string[] = []
    const free: string[] = []
    for (const id of P) {
        const d = s.moved[id]
        if (d === -1) out.push(id)
        else if (d !== undefined && d < s.days) plan[d].push(id)
        else if (!hasPoint(stop(id))) loose.push(id)
        else free.push(id)
    }
    const isFar = (ids: string[]) => hasPoint(s.home) && distanceKm(s.home, stop(ids[0]))! > FAR_KM
    const want = (ids: string[]) => Math.max(...ids.map(id => s.picks[id]))
    const groups = [...new Set(free.map(id => (stop(id).allDay ? id : stop(id).area)))]
        .map(a => free.filter(id => (stop(id).allDay ? id : stop(id).area) === a))
        .sort((a, b) => Number(!!stop(b[0]).allDay) - Number(!!stop(a[0]).allDay) || want(b) - want(a) || Number(isFar(b)) - Number(isFar(a)) || cost(b) - cost(a))
    const left: string[] = []
    for (const group of groups) {
        const g = [...group].sort((a, b) => s.picks[b] - s.picks[a]), alone = isFar(g)
        while (g.length) {
            const days = D.filter(i => (!alone || !plan[i].length) && fits(i, [...plan[i], ...g]))
            if (days.length) {
                // 遠的給時間最多的那天，近的填到最空的那天
                const load = (i: number) => (alone ? -cap(i) : cost(plan[i]) / Math.max(1, cap(i)))
                plan[days.sort((x, y) => load(x) - load(y))[0]].push(...g)
                break
            }
            left.push(g.pop()!)
        }
    }
    // 剩下的一站一站補進空檔，一定要的先補，盡量找順路的那天
    left.sort((a, b) => s.picks[b] - s.picks[a])
    for (const id of left) {
        // 每天都從住宿出發，所以住宿附近的站放哪天都算順路
        const base = isFar([id]) || !hasPoint(s.home) ? 99 : distanceKm(s.home, stop(id))!
        const detour = (i: number) => Math.min(base, ...(plan[i].length ? plan[i].map(y => (hasPoint(stop(y)) ? distanceKm(stop(y), stop(id))! : 99)) : [5]))
        const day = D.filter(i => detour(i) <= DETOUR_KM && fits(i, [...plan[i], id])).sort((x, y) => detour(x) - detour(y))[0]
        if (day === undefined) out.push(id)
        else plan[day].push(id)
    }

    /** 這天實際的順序：自己排過的在前，其他自動 */
    const seq = (i: number) => {
        const o = (s.order[i] || []).filter(id => plan[i].includes(id))
        return o.length ? [...o, ...arrange(i, plan[i].filter(id => !o.includes(id)))] : arrange(i, plan[i])
    }
    const lines = D.map(i => line(i, seq(i)))
    const badOf = (i: number) => lines[i].rows.filter(r => r.bad).length
    const bad = D.reduce((n, i) => n + badOf(i), 0)
    const need = P.reduce((n, id) => n + stayOf(id) + 30, 0)
    const have = D.reduce((n, i) => n + cap(i), 0)

    /** 空檔夠大時建議加一站：加了也來得及、而且順路 */
    const tipOf = (i: number, skip: string[] = []): string | null => {
        if (!open(i) || lines[i].gap < 90 || plan[i].some(id => stop(id).allDay)) return null
        const here = seq(i)
        const c = [...out, ...all.filter(x => !s.picks[x.id]).map(x => x.id)].filter(id => {
            const x = stop(id)
            if (skip.includes(id) || !hasPoint(x) || x.allDay || shut(id, i) || here.includes(id)) return false
            const km = Math.min(...[s.home, ...here.map(stop)].filter(hasPoint).map(q => distanceKm(q, x)!))
            if (km >= 6) return false
            const r = line(i, [...here, id])
            return !r.rows.some(z => z.bad) && r.end <= DINNER_AT + 10 && fits(i, [...plan[i], id])
        })
        return c[0] ?? null
    }

    type Fix = { text: string; move?: number; first?: boolean; stay?: number }
    /** 有問題的站給一個最適合的修正 */
    const fixOf = (i: number, id: string): Fix => {
        const other = () => D.find(j => j !== i && open(j) && !shut(id, j) && !line(j, arrange(j, [...plan[j], id])).rows.some(r => r.bad))
        const go = (j?: number): Fix => (j === undefined ? { text: '先放備案', move: -1 } : { text: `改到 ${dayText(s.startDate, j)}`, move: j })
        if (shut(id, i)) return go(other())
        const here = seq(i), front = [id, ...here.filter(x => x !== id)]
        if (here[0] !== id && !line(i, front).rows.some(r => r.bad)) return { text: '改成先去這裡', first: true }
        const row = lines[i].rows.find(r => r.id === id)!
        const room = Math.floor((Math.min(stop(id).close ?? 1e4, win(i)[1] + 15) - row.start) / 15) * 15
        if (room >= 30 && room < row.min && !row.bad.startsWith('約')) return { text: `縮短成 ${room} 分`, stay: room }
        return go(other())
    }

    /** 照現在的分法全部固定下來，之後只動使用者改的那一站 */
    const pinned = () => {
        const m = { ...s.moved }
        plan.forEach((ids, i) => ids.forEach(id => { m[id] = i }))
        out.forEach(id => { m[id] = -1 })
        return m
    }
    const usable = D.filter(i => open(i) || plan[i].length)
    const filled = usable.filter(i => plan[i].length)

    return { D, P, plan, out, loose, lines, stop, stayOf, win, open, cap, shut, seq, cost, line, badOf, bad, need, have, tipOf, fixOf, pinned, usable, filled }
}
export type Plan = ReturnType<typeof computePlan>

/** 完成度：固定配分，不是 AI 評的 */
export function scorePlan(p: Plan, o: { arr: boolean; dep: boolean; hotel: boolean; food?: boolean; points?: boolean; tips?: boolean }): { items: PlanScore[]; total: number } {
    const items: PlanScore[] = [
        { id: 'booked', got: (o.arr ? 7 : 0) + (o.dep ? 7 : 0) + (o.hotel ? 6 : 0), full: 20 },
        { id: 'days', got: p.usable.length ? Math.round(25 * p.filled.length / p.usable.length) : 0, full: 25 },
        { id: 'time', got: p.filled.length ? Math.max(0, 20 - 7 * p.bad) : 0, full: 20 },
        { id: 'travel', got: p.filled.length ? 10 : 0, full: 15 },
        { id: 'meal', got: p.filled.length ? (o.food ? 10 : 5) : 0, full: 10 },
        { id: 'tips', got: (o.points ? 5 : 0) + (o.tips ? 5 : 0), full: 10 },
    ]
    return { items, total: items.reduce((n, x) => n + x.got, 0) }
}
