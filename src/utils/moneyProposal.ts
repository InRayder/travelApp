/** Claude 提的記帳、票券、票價：對到現在的內容、列出前後差別、套用。它看不到原本的，所以重複不重複由這裡比 */
import { legText, outEvent } from '../../shared/takeout'
import type { Currency, Day, Event, Expense, Settings, Transport, TransportPass } from '../stores/types'
import { webUrl } from './discounts'
import { convertAmount } from './eventForm'
import { bindLeg, fareOf, forEachLeg, isPriced, setLegFare } from './passLegs'
import { CATEGORY, type ChangeView } from './proposalView'

export interface ExpenseChange {
    type: 'expense'
    set: { title: string; amount: number; currency: string; category: string; date: string; payer?: string; onlyPayer?: boolean; taxFree?: boolean }
}
/** 哪一站的第幾段；leg 是提案當時那一段的樣子 */
interface LegAt { day: number; id: string; title: string; time: string; n: number; leg: string }
export interface PassChange { type: 'pass'; use: LegAt[]; set: Omit<TransportPass, 'id' | 'imageUrl' | 'coverKeys'> }
export interface FareChange { type: 'fare'; at: LegAt; set: { fare: number; currency: string; source: string } }

export interface MoneyParts {
    days: Day[]
    passes?: TransportPass[]
    expenses?: Expense[]
    currencies?: Record<string, Currency>
    settings?: Pick<Settings, 'currency'>
    nameOf?: (id: string) => string
}

const money = (n: number, code: string, currencies: MoneyParts['currencies']) => `${currencies?.[code]?.symbol || `${code} `}${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`

// ---- 記帳 ----
export function viewExpense(p: MoneyParts, { set }: ExpenseChange): ChangeView {
    const twin = p.expenses?.some(e => e.kind !== 'settlement' && e.date === set.date && e.currency === set.currency && Number(e.amount) === set.amount)
    return {
        type: 'add', title: set.title, day: -1, where: `記帳：${set.date}`, about: 'expense', state: twin ? 'changed' : 'ok',
        lines: [
            { label: '金額', from: '', to: money(set.amount, set.currency, p.currencies) },
            { label: '類別', from: '', to: CATEGORY[set.category] || set.category },
            ...(set.payer ? [{ label: '誰付的', from: '', to: p.nameOf?.(set.payer) || set.payer }] : []),
            { label: '分攤', from: '', to: set.onlyPayer ? '只算付錢的人' : '大家平分' },
            ...(set.taxFree ? [{ label: '退稅', from: '', to: '結帳時辦了免稅' }] : []),
        ],
    }
}
/** payer：沒寫誰付的，用使用者選的 */
export function expenseOf({ set }: ExpenseChange, ctx: { payer: string; travelers: string[]; japan: boolean }): Expense {
    const payer = set.payer || ctx.payer
    return {
        id: '', title: set.title, amount: set.amount, currency: set.currency, category: set.category, date: set.date, payer,
        split: [], splitMethod: 'average', involved: set.onlyPayer ? [payer] : [...ctx.travelers], customShares: {},
        ...(set.taxFree && ctx.japan && set.currency === 'JPY' ? { refund: { by: payer } } : {}),
    }
}

// ---- 票價、票券 ----
/** 先用 id 找，可能已經換到別天；舊資料沒有 id 時，用當天的名稱和時間找 */
function findLeg(days: Day[], at: LegAt): { e: Event; t: Transport; day: number } | null {
    for (let day = 0; day < days.length; day++) {
        const e = days[day].events.find(x => at.id ? x.id === at.id : day === at.day && x.title === at.title && x.time === at.time), t = e?.transports?.[at.n]
        if (e && t) return { e, t, day }
    }
    return null
}
const legNow = (t: Transport) => legText(outEvent({ transports: [t] } as Event).transports![0])
const baseOf = (p: MoneyParts) => p.settings?.currency || 'JPY'
/** 換成那一站用的幣別 */
function fareIn(p: MoneyParts, e: Event, set: FareChange['set']) {
    const code = e.currency || baseOf(p)
    return { code, fare: Math.round(code === set.currency ? set.fare : convertAmount(set.fare, set.currency, code, p.currencies || {})) }
}

export function viewFare(p: MoneyParts, c: FareChange): ChangeView {
    const found = findLeg(p.days, c.at), view: ChangeView = { type: 'update', title: `到「${found?.e.title || c.at.title}」的票價`, day: found?.day ?? c.at.day, lines: [], state: 'missing' }
    if (!found) return view
    const was = fareOf(found.e, found.t), { code, fare } = fareIn(p, found.e, c.set), web = webUrl(c.set.source)
    view.lines.push({ label: `一個人，${c.at.leg}`, from: was ? money(was, code, p.currencies) : '', to: money(fare, code, p.currencies), ...(web ? { web } : {}) })
    return { ...view, state: was === fare ? 'same' : legNow(found.t) !== c.at.leg ? 'changed' : 'ok' }
}

const passFields: { label: string; text: (x: Partial<TransportPass>, p: MoneyParts) => string }[] = [
    { label: '一個人', text: (x, p) => x.price ? money(x.price, x.currency || baseOf(p), p.currencies) : '' },
    { label: '可以用', text: x => x.days ? `${x.days} 天${x.flexible ? '，任選' : ''}` : '' },
    { label: '能搭', text: x => x.covers || '' },
    { label: '條件', text: x => x.conditions || '' },
]
const passNamed = (passes: TransportPass[] | undefined, name: string) => passes?.find(x => x.name.trim() === name)

export function viewPass(p: MoneyParts, c: PassChange): ChangeView {
    const had = passNamed(p.passes, c.set.name), next = { ...had, ...c.set }, web = webUrl(c.set.source), old = webUrl(had?.source)
    const lines: ChangeView['lines'] = []
    for (const f of passFields) {
        const from = had ? f.text(had, p) : '', to = f.text(next, p)
        if (from !== to) lines.push({ label: f.label, from, to })
    }
    const legs = c.use.map(at => ({ at, found: findLeg(p.days, at) })), gone = legs.filter(l => !l.found)
    const put = legs.filter(l => l.found && l.found.t.passId !== (had?.id || ''))
    const stopText = (l: typeof legs[number]) => `第 ${(l.found?.day ?? l.at.day) + 1} 天到「${l.found?.e.title || l.at.title}」`
    if (put.length) lines.push({ label: '用在', from: '', to: put.map(stopText).join('\n') })
    if (web && web !== old) lines.push({ label: '網頁', from: old && new URL(old).hostname, to: '附上連結', web })
    const touched = gone.length > 0 || legs.some(l => l.found && legNow(l.found.t) !== l.at.leg)
    return { type: had ? 'update' : 'add', title: c.set.name, day: -1, where: '票券', about: 'pass', lines, state: !lines.length ? 'same' : touched ? 'changed' : 'ok' }
}

/** 交通段要改，先換成自己的一份，不動原本的行程 */
function own(days: Day[], at: LegAt) {
    const found = findLeg(days, at)
    if (!found) return null
    const list = days[found.day].events, i = list.indexOf(found.e)
    list[i] = { ...found.e, transports: found.e.transports!.map(t => ({ ...t })) }
    return { e: list[i], t: list[i].transports![at.n] }
}
/** p.days、p.passes 是已經複製過的，直接改 */
export function applyFare(p: MoneyParts, c: FareChange) {
    const leg = own(p.days, c.at)
    if (leg) setLegFare(leg.e, leg.t, fareIn(p, leg.e, c.set).fare, true)
}
export function applyPass(p: MoneyParts & { passes: TransportPass[] }, c: PassChange) {
    const had = passNamed(p.passes, c.set.name), id = had?.id || crypto.randomUUID()
    const { flexible, conditions, source, ...set } = c.set, web = webUrl(source)
    const next: TransportPass = { imageUrl: '', ...had, ...set, id, ...(web ? { source: web } : {}), ...(conditions ? { conditions } : {}) }
    if (flexible) next.flexible = true
    else delete next.flexible
    if (had) p.passes[p.passes.indexOf(had)] = next
    else p.passes.push(next)
    // 原本沒填票價的票券，已經用它搭的那幾段改成「票券包含」
    if (had && !isPriced(had)) {
        const bound: LegAt[] = []
        forEachLeg(p.days, (e, t, _key, day) => { if (t.passId === id) bound.push({ day, id: e.id || '', title: e.title, time: e.time, n: e.transports!.indexOf(t), leg: '' }) })
        for (const at of bound) { const leg = own(p.days, at); if (leg) bindLeg(leg.e, leg.t, id, p.passes) }
    }
    for (const at of c.use) { const leg = own(p.days, at); if (leg) bindLeg(leg.e, leg.t, id, p.passes) }
}
