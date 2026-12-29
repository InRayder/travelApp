/**
 * 行程內容兩個人都改過時怎麼合（純函式）。記帳另外合，見 expenseMerge.ts。
 * base＝改之前的樣子，mine＝我改的（還沒送出），theirs＝旅伴已經存上去的。
 * - 只有一邊改的用那一邊；兩邊改成不一樣的，留後送出的（mine），記進 clashes 讓畫面提醒
 * - 清單裡的東西照 id 一筆一筆合；一邊刪掉、一邊改過，留改過的，不讓別人剛寫的不見
 * - 站可以換天、放進備案，刪掉一天時後面的天會往前移：所以每天和備案一起合，用站的 id 找它現在在哪
 */
import type { CloudDoc, CloudDocs } from '../stores/tripCore/cloudDocs'
import { hashString, stableStringify } from '../stores/tripCore/cloudDocs'
import { formatDayDateStr } from '../stores/tripCore/dates'
import { place } from './mergeShared'

export interface TripClash {
    /** 在哪裡：文件路徑 */
    rel: string
    /** 哪一站、哪一項；空的是文件本身 */
    name: string
    key: string
    mine: unknown
    theirs: unknown
}
type Doc = Record<string, any>

const isObj = (v: unknown): v is Doc => !!v && typeof v === 'object' && !Array.isArray(v)
const LONG = 2000
/** 圖片之類的長字串換成指紋：記在這台裝置的底稿才不會太大 */
export const slim = (v: any): any => typeof v === 'string' ? (v.length > LONG ? '#' + hashString(v) : v)
    : Array.isArray(v) ? v.map(slim) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, slim(x)])) : v
const same = (a: unknown, b: unknown) => a === b || stableStringify(slim(a) ?? null) === stableStringify(slim(b) ?? null)

/** 要一起看的欄位：只換一半會變成錯的地點、錯的時間 */
const GROUPS = [['location', 'lat', 'lng', 'mapUrl', 'mapName', 'local'], ['time', 'endTime', 'duration'], ['cost', 'currency']]
/** 整塊當一格 */
const WHOLE = new Set(['destination', 'stayInfo', 'highlight', 'lastTrain'])
/** 自己寫的長文字：兩個人都改過就都留，不提醒 */
const NOTES = new Set(['notes', 'user_notes', 'tips', 'desc'])
const strings = (l: unknown[]) => l.every(v => typeof v === 'string') && new Set(l).size === l.length
const keyed = (l: unknown[]) => l.every(v => isObj(v) && !!v.id) && new Set(l.map(v => (v as Doc).id)).size === l.length

interface Ctx { rel: string; name: string; clashes: TripClash[] }

function value(b: unknown, m: unknown, t: unknown, key: string, ctx: Ctx): unknown {
    if (same(m, t) || same(b, m)) return t
    if (same(b, t)) return m
    if (Array.isArray(m) && Array.isArray(t)) {
        const old = Array.isArray(b) ? b : []
        if (m.length + t.length && strings(m) && strings(t)) {
            const was = new Set(old), mine = new Set(m), theirs = new Set(t)
            return place(t, m, new Set([...t, ...m].filter(v => !was.has(v) || (mine.has(v) && theirs.has(v)))))
        }
        if (keyed(m) && keyed(t)) return list(old as Doc[], m, t, ctx)
    }
    if (isObj(m) && isObj(t) && !WHOLE.has(key)) return fields(isObj(b) ? b : {}, m, t, ctx)
    if (NOTES.has(key) && typeof m === 'string' && typeof t === 'string' && m.trim() && t.trim()) return m.includes(t.trim()) ? m : t.includes(m.trim()) ? t : `${t}\n${m}`
    ctx.clashes.push({ rel: ctx.rel, name: ctx.name, key, mine: m, theirs: t })
    return m
}

function list(b: Doc[], m: Doc[], t: Doc[], ctx: Ctx): Doc[] {
    const map = (l: Doc[]) => new Map(l.map(v => [v.id as string, v]))
    const bm = map(b), mm = map(m), tm = map(t), out = new Map<string, Doc>()
    for (const id of new Set([...tm.keys(), ...mm.keys()])) {
        const v = item(bm.get(id), mm.get(id), tm.get(id), ctx)
        if (v) out.set(id, v)
    }
    return place([...tm.keys()], [...mm.keys()], new Set(out.keys())).map(id => out.get(id)!)
}

/** 一筆東西；undefined 是那一邊沒有。回傳 undefined 就是刪掉 */
function item(b: Doc | undefined, m: Doc | undefined, t: Doc | undefined, ctx: Ctx): Doc | undefined {
    if (m && t) return fields(b || {}, m, t, { ...ctx, name: String(m.title || m.text || m.name || ctx.name) })
    const left = m || t
    return !left || (b && same(b, left)) ? undefined : left
}

function fields(b: Doc, m: Doc, t: Doc, ctx: Ctx): Doc {
    const keys = [...new Set([...Object.keys(t), ...Object.keys(m)])], out: Doc = {}, done = new Set<string>()
    const pick = (d: Doc, g: string[]) => g.map(k => d[k] ?? null)
    if (['category', 'time'].some(k => k in m || k in t)) for (const g of GROUPS) {
        g.forEach(k => done.add(k))
        const pm = pick(m, g), pt = pick(t, g), pb = pick(b, g)
        const mineWins = !same(pm, pt) && !same(pb, pm)
        if (mineWins && !same(pb, pt)) ctx.clashes.push({ rel: ctx.rel, name: ctx.name, key: g[0], mine: m[g[0]], theirs: t[g[0]] })
        const from = mineWins ? m : t
        g.forEach(k => { if (from[k] !== undefined) out[k] = from[k] })
    }
    for (const k of keys) {
        if (done.has(k)) continue
        const v = k === '_o' || k === '_i' ? t[k] ?? m[k] : k === 'location' && isObj(m[k]) && isObj(t[k]) ? whole(b[k], m[k], t[k], k, ctx) : value(b[k], m[k], t[k], k, ctx)
        if (v !== undefined) out[k] = v
    }
    return out
}
function whole(b: unknown, m: unknown, t: unknown, key: string, ctx: Ctx) {
    if (same(m, t) || same(b, m)) return t
    if (!same(b, t)) ctx.clashes.push({ rel: ctx.rel, name: ctx.name, key, mine: m, theirs: t })
    return m
}

/** 匯率：自己填的優先；都是自動更新的，用哪個都可以，不用提醒 */
function currencies(b: Doc = {}, m: Doc = {}, t: Doc = {}, ctx: Ctx): Doc {
    const out: Doc = {}
    for (const c of new Set([...Object.keys(t), ...Object.keys(m)])) {
        const mine = m[c], theirs = t[c]
        if (same(b[c], mine)) { if (theirs !== undefined) out[c] = theirs }
        else if (same(b[c], theirs)) { if (mine !== undefined) out[c] = mine }
        else if (!mine || !theirs || same(mine, theirs)) out[c] = mine || theirs
        else if (!mine.manual) out[c] = theirs.manual || String(theirs.at || '') > String(mine.at || '') ? theirs : mine
        else {
            out[c] = mine
            if (theirs.manual && theirs.rate !== mine.rate) ctx.clashes.push({ rel: ctx.rel, name: mine.name || c, key: 'rate', mine: mine.rate, theirs: theirs.rate })
        }
    }
    return out
}

/** 一個清單分類、一篇攻略、一張票券 */
export function mergeOne(rel: string, base: CloudDoc | undefined, mine: CloudDoc, theirs: CloudDoc): { doc: CloudDoc; clashes: TripClash[] } {
    const ctx: Ctx = { rel, name: String(mine.name || mine.title || mine._key || ''), clashes: [] }
    return { doc: fields(base || {}, mine, theirs, ctx), clashes: ctx.clashes }
}

/** 一站：編輯視窗開著時旅伴改了，只存我動過的 */
export function mergeStop<T extends object>(base: T, mine: T, theirs: T): T {
    // 表單會補上空白的欄位，不算改過
    const blank = (v: unknown) => v === undefined || v === '' || (Array.isArray(v) && !v.length)
    const b = base as Doc, m = Object.fromEntries(Object.entries(mine as Doc).filter(([k, v]) => !(blank(v) && blank(b[k])))) as Doc
    for (const k of Object.keys(b)) if (!(k in m) && blank(b[k])) m[k] = b[k]
    return fields(b, m, theirs, { rel: '', name: '', clashes: [] }) as T
}

const TRIP = 'trip', isDay = (rel: string) => rel.startsWith('days/')
const indexOf = (rel: string) => parseInt(rel.slice('days/d'.length), 10)
const dayRel = (i: number) => 'days/d' + String(i).padStart(3, '0')

/** 一邊的行程：每一天，和每一站在第幾天（-1 是備案） */
interface Side { days: Doc[]; at: Map<string, { day: number; ev: Doc }> }
function side(docs: CloudDocs): Side {
    const at: Side['at'] = new Map(), days: Doc[] = []
    const add = (day: number, events: Doc[] = []) => events.forEach(ev => {
        let id = String(ev.id || '~' + hashString(stableStringify(ev)))
        while (at.has(id)) id += '+'
        at.set(id, { day, ev })
    })
    for (const rel of Object.keys(docs).filter(isDay).sort()) days[indexOf(rel)] = docs[rel]
    const full = Array.from(days, d => d || { events: [] })
    full.forEach((d, i) => add(i, d.events))
    add(-1, docs[TRIP]?.backups)
    return { days: full, at }
}

/**
 * 那一邊的每一天是原本的哪一天：'b3' 是原本的第 3 天（從 0 算），'n0' 是後來新加的。
 * 天數變少時，看站跑去哪裡找出刪掉的是哪天（順序不會變，所以是找最對得上的對法）
 */
function tokens(b: Side, s: Side): string[] {
    const nb = b.days.length, ns = s.days.length
    if (!nb || ns >= nb) return s.days.map((_, j) => !nb || j < nb ? `b${j}` : `n${j - nb}`)
    const votes = Array.from({ length: nb }, () => Array<number>(ns).fill(0)), gone = Array<number>(nb).fill(0)
    for (const [id, x] of b.at) {
        if (x.day < 0) continue
        const now = s.at.get(id)?.day ?? -1
        if (now < 0) gone[x.day]++
        else votes[x.day][now]++
    }
    // best[i][j]：原本的前 i 天對到現在的前 j 天，最多幾站對得上
    const best = Array.from({ length: nb + 1 }, () => Array<number>(ns + 1).fill(-Infinity))
    best[0][0] = 0
    for (let i = 1; i <= nb; i++) for (let j = 0; j <= Math.min(i, ns); j++) best[i][j] = Math.max(best[i - 1][j] + gone[i - 1], j ? best[i - 1][j - 1] + votes[i - 1][j - 1] : -Infinity)
    const out = Array<string>(ns)
    for (let i = nb, j = ns; j > 0; i--) if (best[i][j] !== best[i - 1][j] + gone[i - 1]) out[--j] = `b${i - 1}`
    return out
}
const rest = (d: Doc | undefined): Doc => { const { events: _e, dateStr: _d, _i: _n, ...r } = d || {}; return r }

/**
 * 主文件和每一天一起合。mine、theirs 要有主文件；base 可以缺（這台裝置沒有底稿），缺的部分兩邊都留。
 */
export function mergePlan(base: CloudDocs, mine: CloudDocs, theirs: CloudDocs): { docs: CloudDocs; clashes: TripClash[] } {
    const clashes: TripClash[] = [], b = side(base), m = side(mine), t = side(theirs)
    const mt = tokens(b, m), tt = tokens(b, t)
    // 有一邊刪掉的天就不留；新加的排後面
    const old = b.days.length ? b.days.map((_, i) => `b${i}`).filter(x => mt.includes(x) && tt.includes(x)) : (mt.length > tt.length ? mt : tt)
    const added = [mt, tt].map(l => l.filter(x => x[0] === 'n')).sort((x, y) => y.length - x.length)[0]
    const days = [...old, ...added]

    const put = new Map<string, Doc[]>([['', []], ...days.map((d): [string, Doc[]] => [d, []])])
    for (const id of place([...t.at.keys()], [...m.at.keys()], new Set([...t.at.keys(), ...m.at.keys()]))) {
        const B = b.at.get(id), M = m.at.get(id), T = t.at.get(id)
        const inMine = M && (mt[M.day] ?? ''), inTheirs = T && (tt[T.day] ?? ''), before = B && (B.day < 0 ? '' : `b${B.day}`)
        const want = inMine !== undefined && (inMine !== before || inTheirs === undefined) ? inMine : inTheirs!
        const day = days.includes(want) ? want : ''
        const ev = item(B?.ev, M?.ev, T?.ev, { rel: day ? dayRel(days.indexOf(day)) : TRIP, name: '', clashes })
        if (ev) put.get(day)!.push(ev)
    }

    const ctx: Ctx = { rel: TRIP, name: '', clashes }
    const strip = (d: CloudDoc | undefined): Doc => { const { backups: _b, currencies: _c, ...r } = d || {}; return r }
    const main = fields(strip(base[TRIP]), strip(mine[TRIP]), strip(theirs[TRIP]), ctx)
    main.currencies = currencies(base[TRIP]?.currencies, mine[TRIP]?.currencies, theirs[TRIP]?.currencies, ctx)
    main.backups = put.get('')
    const docs: CloudDocs = { [TRIP]: main }
    const dated = main.startDate && !isNaN(Date.parse(main.startDate))
    days.forEach((d, i) => {
        const M = m.days[mt.indexOf(d)], T = t.days[tt.indexOf(d)], rel = dayRel(i)
        docs[rel] = {
            ...fields(rest(d[0] === 'b' ? b.days[+d.slice(1)] : undefined), rest(M || T), rest(T || M), { rel, name: '', clashes }),
            dateStr: dated ? formatDayDateStr(main.startDate, i) : (T || M)?.dateStr ?? '',
            events: put.get(d)!.sort((x, y) => String(x.time || '').localeCompare(String(y.time || ''))),
            _i: i
        }
    })
    return { docs, clashes }
}
