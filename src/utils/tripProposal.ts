/** 聊天 App 提出的修改：對到現在的行程、列出前後差別、套用。攻略和清單的在 listProposal.ts，記帳和票券在 moneyProposal.ts */
import { legText, type OutEvent, type OutTransport } from '../../shared/takeout'
import { kindName } from '../data/placeKinds'
import type { ConversationPhrase } from '../stores/conversations'
import type { Booking, ChecklistCategory, Day, Event, EventDiscount, Guide, LastTrain, TransportPass } from '../stores/types'
import { cleanBooking, shortDate } from './booking'
import { cleanDiscount, webUrl } from './discounts'
import { cleanLastTrain, lastTrainText } from './lastTrain'
import { applyGuide, applyList, viewGuide, viewList, type GuideChange, type ListChange } from './listProposal'
import { applyFare, applyPass, viewExpense, viewFare, viewPass, type ExpenseChange, type FareChange, type MoneyParts, type PassChange } from './moneyProposal'
import { viewPhrase, type PhraseChange } from './phraseProposal'
import { guessKind, kindOf } from './placeKind'
import { CATEGORY, mapLink, type ChangeView } from './proposalView'
import { dayIsoDate } from './today'
import { diffMinutes } from './time'
import { distanceKm } from '../services/tripCheck'

type ProposalSet = Partial<Pick<Event, 'title' | 'time' | 'endTime' | 'location' | 'lat' | 'lng' | 'notes' | 'kind'>> & {
    category?: 'fun' | 'food' | 'shop' | 'stay' | 'flight'
    transports?: OutTransport[]
    // 下面三個和原本的合在一起，沒給的欄位留著
    booking?: Booking
    stayInfo?: Partial<NonNullable<Event['stayInfo']>>
    discounts?: EventDiscount[]
    /** 加在原本的備註後面 */
    addNote?: string
}

export type { ChangeView }

/** 伺服器存的格式（api/_lib/proposals.js）。day、to 從 0 開始；before 是提案當時那一站的樣子 */
type StopChange =
    | { type: 'add'; day: number; set: ProposalSet }
    | { type: 'update'; day: number; id: string; before: OutEvent; to?: number; set: ProposalSet }
    | { type: 'remove'; day: number; id: string; before: OutEvent }
    | { type: 'lastTrain'; day: number; set: LastTrain }
/** 開新行程：changes 是對一趟空白行程的修改。days 是幾天 */
export interface NewTrip { title: string; startDate: string; days: number; country: string; city?: string; people?: number }
export const emptyTrip = (t: NewTrip) => ({ startDate: t.startDate, days: Array.from({ length: t.days }, (): Day => ({ dateStr: '', events: [] })), backups: [], attractionGuides: {}, checklists: [], passes: [] })

export type ProposalChange = StopChange | GuideChange | ListChange | PassChange | FareChange | ExpenseChange | PhraseChange
export const isExpense = (c: ProposalChange): c is ExpenseChange => c.type === 'expense'
export const isPhrase = (c: ProposalChange): c is PhraseChange => c.type === 'phrase'

/** 會被改到的部分；store 直接就能用 */
export interface TripParts {
    days: Day[]
    backups: Event[]
    attractionGuides: Record<string, Guide>
    checklists: ChecklistCategory[]
    passes: TransportPass[]
}

const PIN = '圖釘'
const timeText = (e: ProposalSet | OutEvent) => e.endTime ? `${e.time || ''}–${e.endTime}` : e.time || ''
const legsText = (e: ProposalSet | OutEvent) => (e.transports || []).map(legText).join('，再')
/** 小數 5 位約 1 公尺，再細的差別不算有改 */
const pinText = (e: ProposalSet | OutEvent) => Number.isFinite(e.lat) && Number.isFinite(e.lng) ? `${+e.lat!.toFixed(5)}, ${+e.lng!.toFixed(5)}` : ''

const FIELDS: { label: string; text: (e: ProposalSet | OutEvent) => string }[] = [
    { label: '名稱', text: e => e.title || '' },
    { label: '時間', text: timeText },
    { label: '地點', text: e => e.location || '' },
    { label: PIN, text: pinText },
    { label: '類別', text: e => CATEGORY[e.category || ''] || '' },
    { label: '怎麼到', text: legsText },
    { label: '備註', text: e => e.notes || '' },
]

/** 一行前後差別；圖釘多寫移了多遠、給地圖網址，不用自己看數字 */
function lineOf(f: typeof FIELDS[number], was: OutEvent | null, next: ProposalSet | OutEvent): ChangeView['lines'][number] {
    const line = { label: f.label, from: was ? f.text(was) : '', to: f.text(next) }
    if (f.label !== PIN || !line.to) return line
    const km = line.from ? distanceKm(was!, next) : null
    const moved = km === null ? '' : `（移約 ${km < 1 ? `${Math.max(1, Math.round(km * 1000))} 公尺` : `${km.toFixed(1)} 公里`}）`
    return { ...line, to: line.to + moved, map: mapLink(line.to) }
}

const bookingText = (b?: Booking) => b ? [
    b.status === 'booked' ? '已訂' : '待訂', b.code && `確認碼 ${b.code}`, b.deadline && `${shortDate(b.deadline)} 前要訂`, b.freeCancelUntil && `${shortDate(b.freeCancelUntil)} 前可免費取消`,
].filter(Boolean).join('，') : ''
const stayText = (s?: Event['stayInfo']) => s?.startDate && s.endDate ? `${shortDate(s.startDate)} ${s.checkIn} 入住，${shortDate(s.endDate)} ${s.checkOut} 退房` : ''
const discountText = (d?: EventDiscount) => d ? [d.name, d.terms, d.code && `代碼 ${d.code}（未驗證）`, d.until && `到 ${shortDate(d.until)}`].filter(Boolean).join('，') : ''
const kindText = (e: Event) => { const k = kindOf(e); return k ? kindName(k) : '' }

/** 有提到才列的：類型、預訂、住宿日期、優惠。確認碼不會給聊天 App，所以拿現在的來比，不看提案當時的 */
function extraLines(set: ProposalSet, was: Event | null, next: Event): ChangeView['lines'] {
    const lines: ChangeView['lines'] = []
    const line = (label: string, from: string, to: string, web?: string) => { if (from !== to) lines.push({ label, from, to, ...(web ? { web } : {}) }) }
    if (set.kind) line('類型', was ? kindText(was) : '', kindText(next))
    if (set.booking) line('預訂', bookingText(cleanBooking(was?.booking)), bookingText(next.booking))
    if (set.stayInfo) line('住宿', stayText(was?.stayInfo), stayText(next.stayInfo))
    for (const raw of set.discounts || []) {
        const d = cleanDiscount(raw)
        if (d) line('優惠', discountText(was?.discounts?.find(x => x.name === d.name)), discountText(d), webUrl(d.url))
    }
    return lines
}

/** 末班車：跟著那一天，不是一站 */
function viewLastTrain(days: Day[], c: Extract<ProposalChange, { type: 'lastTrain' }>): ChangeView {
    const was = days[c.day]?.lastTrain, next = cleanLastTrain(c.set), text = (t?: LastTrain) => t ? [lastTrainText(t), t.note].filter(Boolean).join('，') : ''
    const line = { label: '末班車', from: text(was), to: text(next), ...(next?.source ? { web: next.source } : {}) }
    return { type: was ? 'update' : 'add', title: '回住宿的末班車', day: c.day, lines: [line], state: !days[c.day] ? 'noDay' : line.from === line.to ? 'same' : 'ok' }
}

/** 先用 id 找，可能已經換到別天；舊資料沒有 id 時，用當天的名稱和時間找 */
function locate(days: Day[], c: Extract<ProposalChange, { type: 'update' | 'remove' }>): { day: number; event: Event } | null {
    for (let day = 0; day < days.length; day++) {
        const event = days[day].events.find(e => c.id ? e.id === c.id : day === c.day && e.title === c.before.title && e.time === c.before.time)
        if (event) return { day, event }
    }
    return null
}

/** 目前的行程；phrases 是自己加的會話句，不在行程裡 */
type Now = MoneyParts & Partial<Omit<TripParts, 'days' | 'passes'>> & { phrases?: ConversationPhrase[] }
export function viewChange(now: Now, c: ProposalChange): ChangeView {
    const { days, attractionGuides, checklists } = now
    if (c.type === 'expense') return viewExpense(now, c)
    if (c.type === 'phrase') return viewPhrase(now.phrases || [], c)
    if (c.type === 'pass') return viewPass(now, c)
    if (c.type === 'fare') return viewFare(now, c)
    if (c.type === 'guide') return viewGuide(attractionGuides || {}, c)
    if (c.type === 'list') return viewList(checklists || [], c)
    if (c.type === 'lastTrain') return viewLastTrain(days, c)
    if (c.type === 'add') {
        const lines = FIELDS.filter(f => f.label !== '名稱' && f.text(c.set)).map(f => lineOf(f, null, c.set)).concat(extraLines(c.set, null, merge(blank(), c.set)))
        return { type: 'add', title: c.set.title || '', day: c.day, lines, state: days[c.day] ? 'ok' : 'noDay' }
    }
    const found = locate(days, c)
    const e: OutEvent = found?.event || c.before, day = found?.day ?? c.day
    const view = { type: c.type, title: e.title, day, lines: [] as ChangeView['lines'] }
    if (!found) return { ...view, state: 'missing' }
    const touched = day !== c.day || FIELDS.some(f => f.text(e) !== f.text(c.before))
    if (c.type === 'remove') return { ...view, state: touched ? 'changed' : 'ok' }

    const next = merge(found.event, c.set)
    if (c.to !== undefined && c.to !== day) view.lines.push({ label: '日期', from: `第 ${day + 1} 天`, to: `第 ${c.to + 1} 天` })
    for (const f of FIELDS) {
        if (f.text(e) !== f.text(next)) view.lines.push(lineOf(f, e, next))
    }
    view.lines.push(...extraLines(c.set, found.event, next))
    if (c.to !== undefined && !days[c.to]) return { ...view, state: 'noDay' }
    return { ...view, state: !view.lines.length ? 'same' : touched ? 'changed' : 'ok' }
}

const blank = (): Event => ({ id: crypto.randomUUID(), title: '', location: '', category: 'fun', time: '', cost: 0, transports: [] })

/** 站的內容換掉後，跟著舊內容走的欄位要一起處理 */
function merge(e: Event, { booking, stayInfo, discounts, addNote, ...set }: ProposalSet): Event {
    const next: Event = { ...e }
    // 換了地點：舊座標和地圖連結是別的地方；自己選過的類型也一樣
    if (set.location !== undefined && set.location !== e.location) {
        for (const k of ['lat', 'lng', 'mapUrl', 'kind', 'dish', 'local', 'entry'] as const) delete next[k]
    }
    Object.assign(next, set)
    // 和照名稱判斷的一樣就不用記
    if (set.kind && set.kind === guessKind(next)) delete next.kind
    if (addNote && !next.notes?.includes(addNote)) next.notes = [next.notes?.trim(), addNote].filter(Boolean).join('\n')
    if (booking) next.booking = cleanBooking({ ...e.booking, ...booking })
    if (stayInfo) next.stayInfo = { startDate: '', endDate: '', checkIn: '15:00', checkOut: '11:00', ...e.stayInfo, ...stayInfo }
    if (discounts) {
        const add = discounts.map(cleanDiscount).filter(d => d !== null)
        next.discounts = [...(e.discounts || []).filter(d => !add.some(x => x.name === d.name)), ...add]
    }
    // 圖釘移走了，給司機看的當地地址是照舊位置找的
    if (pinText(e) && pinText(e) !== pinText(next)) { delete next.local; delete next.entry }
    // 航班的起飛、抵達是兩地的當地時間，相減不是飛多久
    if ((set.time || set.endTime) && next.category !== 'flight') {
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
 * 套用選到的修改，回傳新的內容（不動原本的）。
 * 對不到站或那一天的就跳過；拿掉的站放到備案，不會真的刪掉。
 * 記帳和會話句不在這裡：記帳要的權限不一樣，會話句不跟著行程（見 TripProposals.vue）。
 */
export function applyChanges(trip: Omit<TripParts, 'passes'> & Omit<MoneyParts, 'days'> & { startDate: string }, changes: ProposalChange[]): TripParts {
    const days = trip.days.map(d => ({ ...d, events: [...d.events] })), backups = [...trip.backups]
    const attractionGuides = { ...trip.attractionGuides }, checklists = trip.checklists.map(l => ({ ...l, items: l.items.map(i => ({ ...i })) }))
    const passes = [...(trip.passes || [])], now = { days, attractionGuides, checklists, passes, currencies: trip.currencies, settings: trip.settings }
    for (const c of changes) {
        if (c.type === 'expense' || c.type === 'phrase') continue
        const { state } = viewChange(now, c)
        if (state === 'missing' || state === 'noDay' || state === 'same') continue
        if (c.type === 'guide') {
            applyGuide(attractionGuides, c)
            continue
        }
        if (c.type === 'list') {
            applyList(checklists, c)
            continue
        }
        if (c.type === 'pass') {
            applyPass(now, c)
            continue
        }
        if (c.type === 'fare') {
            applyFare(now, c)
            continue
        }
        if (c.type === 'lastTrain') {
            days[c.day].lastTrain = cleanLastTrain(c.set)
            continue
        }
        if (c.type === 'add') {
            const event = merge(blank(), c.set), title = event.title
            // 跟攻略同名就連起來，從那一站點得到攻略
            if (event.category !== 'flight' && Object.prototype.hasOwnProperty.call(attractionGuides, title)) event.linkedGuide = title
            days[c.day].events.push(event)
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
        const moved = c.set.transports ? next : { ...next, transports: [] }
        days[c.to].events.push(c.set.stayInfo ? moved : moveStay(moved, trip.startDate, c.to - day))
    }
    return { days, backups, attractionGuides, checklists, passes }
}
