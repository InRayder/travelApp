/**
 * 實際旅程的計算（純函式）：每一站去了沒、幾點到、幾點走，和計畫比起來差多少。
 * 存取在 services/actual；這裡只算，方便測試。
 */
import type { Day, Event } from '../stores/types'
import { dayIsoDate, departureTime, type NowNext } from './today'
import { parseTime, stringifyTime } from './time'

export interface ActualStop {
    /** 去了／沒去／none＝取消紀錄（留著才能同步到別台裝置） */
    s: 'visited' | 'skipped' | 'none'
    /** 到的時間、離開的時間 HH:mm，不記得可以不填 */
    a?: string
    l?: string
    /** 現場按的，還是事後補的 */
    by: 'checkin' | 'manual'
    /** 哪一天 YYYY-MM-DD */
    d: string
    /** 記錄當下的計畫時間：之後改了行程，也還是跟原本的計畫比 */
    p?: string
    t: string
    c?: Event['category']
    /** 行程上沒有、臨時多去的 */
    x?: boolean
    /** 臨時多去的在哪裡（「拍一下」記的才有），城市貼紙用 */
    la?: number
    ln?: number
    /** 什麼時候改的（ISO），兩台裝置合併時新的贏 */
    at: string
}
export type ActualStops = Record<string, ActualStop>

/** 晚幾分鐘以內都算準時 */
export const ON_TIME = 10
/** 還沒按「到了」時，過了計畫時間多久還留在這一站 */
const GRACE = 30
/** 離那一站幾公尺內算到了附近 */
export const NEAR_M = 200

export const recorded = (r?: ActualStop): r is ActualStop => !!r && r.s !== 'none'
export const hm = (now: Date) => `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
export const isHm = (t?: string): t is string => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '')

/** 相差幾分鐘；跨過半夜也算得對 */
export function minutesLate(plan: string, real: string): number {
    const n = parseTime(real) - parseTime(plan)
    return n < -720 ? n + 1440 : n > 720 ? n - 1440 : n
}
/** 「11:52 到，跟計畫一樣準」 */
export function arrivedText(a: string, plan?: string): string {
    const late = plan ? minutesLate(plan, a) : null
    return `${a} 到${late === null ? '' : `，${late ? `比計畫${lateText(late)}` : '跟計畫一樣準'}`}`
}
/** 離開比到早（多半是上午下午選錯）。23:00 到、00:30 走這種跨過半夜的不算 */
export const leftTooEarly = (r: Pick<ActualStop, 'a' | 'l'> | null | undefined): boolean => !!r?.a && !!r.l && minutesLate(r.a, r.l) < 0
/** 算得出來的離開時間 */
const leaveOf = (r: ActualStop | null | undefined) => (r && !leftTooEarly(r) ? r.l || '' : '')

export function lateText(n: number): string {
    if (!n) return '準時'
    const m = Math.abs(n), h = Math.floor(m / 60), t = h ? `${h} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分`
    return `${n > 0 ? '晚' : '早'} ${t}`
}

/** 兩邊合併：同一站以比較晚改的為準 */
export function mergeStops(a: ActualStops, b: ActualStops): ActualStops {
    const out = { ...a }
    for (const [id, r] of Object.entries(b)) if (!out[id] || r.at > out[id].at) out[id] = r
    return out
}

const byTime = (a: Event, b: Event) => a.time.localeCompare(b.time)
const planEnd = (e: Event): string | null => isHm(e.endTime) ? e.endTime : e.duration && e.time ? stringifyTime(parseTime(e.time) + e.duration) : null
const endOf = (list: Event[], i: number) => {
    const e = planEnd(list[i]), next = list[i + 1]
    return e && parseTime(e) >= parseTime(list[i].time) ? parseTime(e) : next ? Math.max(parseTime(departureTime(next)), parseTime(list[i].time)) : parseTime(list[i].time) + 60
}

export interface LiveNext extends NowNext {
    /** 現在待的這一站是按過「到了」的 */
    here: ActualStop | null
}

/**
 * 有了「到了」之後的現在和下一站：
 * 按過的往後推一站；時間到了還沒按的先留著（人可能還在路上），等一下沒按才自動換下一站。
 */
export function liveNowNext(events: Event[], nowMin: number, stops: ActualStops): LiveNext {
    const list = events.filter(e => e.time).sort(byTime)
    const rec = (e: Event) => { const r = e.id ? stops[e.id] : undefined; return recorded(r) ? r : null }
    let last = -1
    list.forEach((e, i) => { if (rec(e)) last = i })
    let current: Event | null = null, next: Event | null = null
    for (let i = last + 1; i < list.length; i++) {
        const start = parseTime(list[i].time), end = endOf(list, i)
        if (start > nowMin || nowMin < (last >= 0 ? end : Math.min(end, start + GRACE))) { next = list[i]; break }
        if (nowMin < end) current = list[i]
    }
    // 人在哪裡：最後按「到了」而且還沒走的那一站
    const at = last >= 0 ? rec(list[last]) : null
    const here = !current && at?.s === 'visited' && !at.l ? at : null
    if (here) current = list[last]
    return { current, next, here, leaveInMinutes: next ? parseTime(departureTime(next)) - nowMin : null, finished: list.length > 0 && !current && !next }
}

// ---- 對照計畫 ----
export interface CompareRow {
    id: string
    title: string
    category?: Event['category']
    plan: string
    planEnd: string
    arrive: string
    leave: string
    status: 'visited' | 'skipped' | 'unknown'
    extra: boolean
    /** 比計畫晚幾分鐘到（負的是早到）；沒記時間是 null */
    late: number | null
    /** 比計畫多待幾分鐘 */
    stay: number | null
    /** 從上一站過來，比計畫多花幾分鐘 */
    travel: number | null
}
export interface CompareDay { index: number; date: string; dateStr: string; rows: CompareRow[]; recorded: number }

export function compareTrip(days: Day[], startDate: string, stops: ActualStops): CompareDay[] {
    const planned = new Set(days.flatMap(d => d.events || []).map(e => e.id))
    return days.map((day, index) => {
        const date = startDate ? dayIsoDate(startDate, index) : ''
        const events = [...(day.events || [])].sort(byTime)
        const rows: CompareRow[] = events.map((e, i) => {
            const r = e.id && recorded(stops[e.id]) ? stops[e.id] : null
            // 沒寫結束時間，就用下一站寫好的出發時間當作計畫離開的時間；都沒寫就不猜
            const nextDep = events[i + 1]?.transports?.find(t => t.dep)?.dep || null
            const went = r?.s === 'visited' ? r : null, plan = r?.p || e.time, end = planEnd(e) || nextDep
            const arrive = went?.a || '', leave = leaveOf(went)
            const prev = i ? events[i - 1] : null, before = prev?.id && stops[prev.id]?.s === 'visited' ? leaveOf(stops[prev.id]) : ''
            const dep = e.transports?.find(t => t.dep)?.dep
            return {
                id: e.id || `${index}-${i}`, title: e.title, category: e.category, plan, planEnd: end || '', arrive, leave, extra: false,
                status: r ? (went ? 'visited' : 'skipped') : 'unknown',
                late: plan && arrive ? minutesLate(plan, arrive) : null,
                stay: arrive && leave && end ? minutesLate(arrive, leave) - minutesLate(e.time, end) : null,
                travel: dep && before && arrive ? minutesLate(before, arrive) - minutesLate(dep, e.time) : null,
            }
        })
        for (const [id, r] of Object.entries(stops)) {
            if (r.s !== 'visited' || r.d !== date || planned.has(id)) continue
            rows.push({ id, title: r.t, category: r.c, plan: '', planEnd: '', arrive: r.a || '', leave: leaveOf(r), status: 'visited', extra: true, late: null, stay: null, travel: null })
        }
        rows.sort((a, b) => (a.arrive || a.plan || '99').localeCompare(b.arrive || b.plan || '99'))
        return { index, date, dateStr: day.dateStr, rows, recorded: rows.filter(r => r.status !== 'unknown').length }
    })
}

export interface ActualSummary {
    planned: number
    visited: number
    skipped: number
    extra: number
    /** 有記到達時間的站數 */
    timed: number
    onTimePct: number | null
    late: number | null
    stay: number | null
    travel: number | null
    /** 每天第一站平均晚幾分鐘 */
    first: number | null
    /** 看得出來的習慣，一句一條；樣本太少就不說 */
    tips: string[]
}
const avg = (l: number[]) => (l.length ? Math.round(l.reduce((s, n) => s + n, 0) / l.length) : null)
const nums = (rows: CompareRow[], k: 'late' | 'stay' | 'travel') => rows.map(r => r[k]).filter((n): n is number => n !== null)
const TYPE: Partial<Record<Event['category'], string>> = { food: '吃飯', fun: '景點', shop: '購物' }

export function summarize(days: CompareDay[]): ActualSummary {
    const rows = days.flatMap(d => d.rows), plan = rows.filter(r => !r.extra), lates = nums(rows, 'late')
    const firsts = days.map(d => d.rows.find(r => !r.extra && r.status !== 'skipped')?.late ?? null).filter((n): n is number => n !== null)
    const first = avg(firsts), travel = nums(rows, 'travel'), tips: string[] = []
    for (const [c, name] of Object.entries(TYPE)) {
        const stay = nums(rows.filter(r => r.category === c), 'stay'), n = avg(stay)
        if (stay.length >= 2 && n !== null && Math.abs(n) >= 10) tips.push(n > 0 ? `${name}平均多待 ${n} 分鐘，下次可以排鬆一點` : `${name}平均提早 ${-n} 分鐘就走，下次可以排緊一點`)
    }
    const tv = avg(travel)
    if (travel.length >= 2 && tv !== null && tv >= 5) tips.push(`交通平均多花 ${tv} 分鐘，下次多抓一點時間`)
    if (firsts.length >= 2 && first !== null && first >= 10) tips.push(`早上第一站平均晚 ${first} 分鐘到，下次可以晚一點開始`)
    const skipDays = days.filter(d => d.rows.some(r => r.status === 'skipped'))
    if (skipDays.length) {
        const full = avg(skipDays.map(d => d.rows.filter(r => !r.extra).length))!
        const others = avg(days.filter(d => d.recorded && !skipDays.includes(d)).map(d => d.rows.filter(r => !r.extra).length))
        if (others !== null && full > others) tips.push(`一天排到 ${full} 站時常常走不完，排 ${others} 站比較剛好`)
    }
    return {
        planned: plan.length, visited: plan.filter(r => r.status === 'visited').length, skipped: plan.filter(r => r.status === 'skipped').length,
        extra: rows.length - plan.length, timed: lates.length, onTimePct: lates.length ? Math.round(lates.filter(n => n <= ON_TIME).length / lates.length * 100) : null,
        late: avg(lates), stay: avg(nums(rows, 'stay')), travel: tv, first, tips: tips.slice(0, 3),
    }
}
