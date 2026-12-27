/** 聊天 App 提出的行程修改：對到現在的行程、列出前後差別、套用 */
import { legText, type OutEvent, type OutTransport } from '../../shared/takeout'
import type { Day, Event } from '../stores/types'
import { dayIsoDate } from './today'
import { diffMinutes } from './time'

type ProposalSet = Partial<Pick<Event, 'title' | 'time' | 'endTime' | 'location' | 'notes'>> & {
    category?: 'fun' | 'food' | 'shop' | 'stay'
    transports?: OutTransport[]
}

/** 伺服器存的格式（api/_lib/proposals.js）。day、to 從 0 開始；before 是提案當時那一站的樣子 */
export type ProposalChange =
    | { type: 'add'; day: number; set: ProposalSet }
    | { type: 'update'; day: number; id: string; before: OutEvent; to?: number; set: ProposalSet }
    | { type: 'remove'; day: number; id: string; before: OutEvent }

export interface ChangeView {
    type: ProposalChange['type']
    title: string
    /** 現在在第幾天；add 是要加到第幾天 */
    day: number
    lines: { label: string; from: string; to: string }[]
    /** changed 之後有人改過、missing 站不見了、noDay 沒有那一天了、same 已經是這樣了 */
    state: 'ok' | 'changed' | 'missing' | 'noDay' | 'same'
}

const CATEGORY: Record<string, string> = { fun: '景點', food: '美食', shop: '購物', stay: '住宿', transport: '交通', flight: '航班' }
const timeText = (e: ProposalSet | OutEvent) => e.endTime ? `${e.time || ''}–${e.endTime}` : e.time || ''
const legsText = (e: ProposalSet | OutEvent) => (e.transports || []).map(legText).join('，再')

const FIELDS: { label: string; keys: (keyof ProposalSet)[]; text: (e: ProposalSet | OutEvent) => string }[] = [
    { label: '名稱', keys: ['title'], text: e => e.title || '' },
    { label: '時間', keys: ['time', 'endTime'], text: timeText },
    { label: '地點', keys: ['location'], text: e => e.location || '' },
    { label: '類別', keys: ['category'], text: e => CATEGORY[e.category || ''] || '' },
    { label: '怎麼到', keys: ['transports'], text: legsText },
    { label: '備註', keys: ['notes'], text: e => e.notes || '' },
]

/** 先用 id 找，可能已經換到別天；舊資料沒有 id 時，用當天的名稱和時間找 */
function locate(days: Day[], c: Exclude<ProposalChange, { type: 'add' }>): { day: number; event: Event } | null {
    for (let day = 0; day < days.length; day++) {
        const event = days[day].events.find(e => c.id ? e.id === c.id : day === c.day && e.title === c.before.title && e.time === c.before.time)
        if (event) return { day, event }
    }
    return null
}

export function viewChange(days: Day[], c: ProposalChange): ChangeView {
    if (c.type === 'add') {
        const lines = FIELDS.filter(f => f.label !== '名稱' && f.text(c.set)).map(f => ({ label: f.label, from: '', to: f.text(c.set) }))
        return { type: 'add', title: c.set.title || '', day: c.day, lines, state: days[c.day] ? 'ok' : 'noDay' }
    }
    const found = locate(days, c)
    const now: OutEvent = found?.event || c.before, day = found?.day ?? c.day
    const view = { type: c.type, title: now.title, day, lines: [] as ChangeView['lines'] }
    if (!found) return { ...view, state: 'missing' }
    const touched = day !== c.day || FIELDS.some(f => f.text(now) !== f.text(c.before))
    if (c.type === 'remove') return { ...view, state: touched ? 'changed' : 'ok' }

    const next = { ...now, ...c.set }
    if (c.to !== undefined && c.to !== day) view.lines.push({ label: '日期', from: `第 ${day + 1} 天`, to: `第 ${c.to + 1} 天` })
    for (const f of FIELDS) {
        if (f.keys.some(k => k in c.set) && f.text(now) !== f.text(next)) view.lines.push({ label: f.label, from: f.text(now), to: f.text(next) })
    }
    if (c.to !== undefined && !days[c.to]) return { ...view, state: 'noDay' }
    return { ...view, state: !view.lines.length ? 'same' : touched ? 'changed' : 'ok' }
}

/** 站的內容換掉後，跟著舊內容走的欄位要一起處理 */
function merge(e: Event, set: ProposalSet): Event {
    const next: Event = { ...e, ...set }
    // 換了地點：舊座標和地圖連結是別的地方；自己選過的類型也一樣
    if (set.location !== undefined && set.location !== e.location) {
        for (const k of ['lat', 'lng', 'mapUrl', 'kind', 'dish', 'local'] as const) delete next[k]
    }
    if (set.time || set.endTime) {
        // 加一天再取餘數：跨過半夜的也算得對
        if (next.time && next.endTime) next.duration = (diffMinutes(next.time, next.endTime) + 1440) % 1440
        else delete next.duration
    }
    return next
}

/** 住宿換到別天：入住、退房日期跟著移 */
function moveStay(e: Event, startDate: string, by: number): Event {
    const s = e.stayInfo
    if (e.category !== 'stay' || !startDate || !s?.startDate || !s.endDate) return e
    const shift = (iso: string) => dayIsoDate(iso, by)
    return { ...e, stayInfo: { ...s, startDate: shift(s.startDate), endDate: shift(s.endDate) } }
}

/**
 * 套用選到的修改，回傳新的行程（不動原本的）。
 * 對不到站或那一天的就跳過；拿掉的站放到備案，不會真的刪掉。
 */
export function applyChanges(trip: { days: Day[]; backups: Event[]; startDate: string }, changes: ProposalChange[]): { days: Day[]; backups: Event[] } {
    const days = trip.days.map(d => ({ ...d, events: [...d.events] })), backups = [...trip.backups]
    for (const c of changes) {
        const { state } = viewChange(days, c)
        if (state === 'missing' || state === 'noDay' || state === 'same') continue
        if (c.type === 'add') {
            const blank: Event = { id: crypto.randomUUID(), title: '', location: '', category: 'fun', time: '', cost: 0, transports: [] }
            days[c.day].events.push(merge(blank, c.set))
            continue
        }
        const { day, event } = locate(days, c)!
        const from = days[day].events, at = from.indexOf(event)
        if (c.type === 'remove') {
            backups.push(...from.splice(at, 1))
            continue
        }
        const next = merge(event, c.set)
        if (c.to === undefined || c.to === day) {
            from[at] = next
            continue
        }
        from.splice(at, 1)
        // 前一站不一樣了，原本的「怎麼到」用不上
        days[c.to].events.push(moveStay(c.set.transports ? next : { ...next, transports: [] }, trip.startDate, c.to - day))
    }
    return { days, backups }
}
