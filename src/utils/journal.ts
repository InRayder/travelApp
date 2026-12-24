/**
 * 旅行手札的資料和計算（純函式）。
 * 一趟一本；一頁是一串「東西」，座標是 720×960 的紙，x、y 是東西的中心，排越後面蓋越上面。
 */
import type { Day, Event, Transport } from '../stores/types'
import type { DiaryEntry } from '../services/diary'
import { distanceKm } from '../services/tripCheck'
import { recorded, type ActualStops } from './actual'
import { stickerSize } from './badge'
import { nearestCity } from './passport'
import { dayIsoDate, localIsoDate, nowMinutes } from './today'
import { getTransportTitle, legArrival } from './transportDisplay'

export const PAGE_W = 720
export const PAGE_H = 960
/** 一本最多幾頁（含封面） */
export const MAX_PAGES = 80

export type JournalKind = 'photo' | 'text' | 'stamp' | 'ap' | 'map' | 'icon' | 'badge' | 'tape' | 'ticket' | 'ink'
export type JournalFont = 'hand' | 'pen' | 'kai' | 'round' | 'bold'
export interface MapPoint { name: string; lat: number; lng: number }
export interface TicketInfo { kind: 'flight' | 'rail' | 'ferry'; title: string; from: string; to: string; dep: string; arr: string; date: string; note: string }

interface Base {
    id: string
    x: number
    y: number
    /** 縮放倍率 */
    s: number
    /** 旋轉角度 */
    r: number
    /** 鎖住，不會再點到 */
    lk?: boolean
    /** 拉長過的寬高 */
    w?: number
    h?: number
}
export type JournalItem = Base & (
    | { t: 'photo'; /** 照片檔的代號 */ file: string; cap: string; frame: 'pola' | 'edge' | 'plain'; tall?: boolean }
    | { t: 'text'; text: string; font: JournalFont; color: string; size: number; bg: '' | 'note' | 'pink' | 'torn' | 'label' }
    | { t: 'stamp'; file: string; name: string; ink: string }
    | { t: 'ap'; art: string }
    | { t: 'map'; name: string; pts: MapPoint[]; look: 'paper' | 'sketch' }
    | { t: 'icon'; art: string }
    | { t: 'badge'; /** 收集到的貼紙，代號像 kind:shrine */ art: string; name: string; date: string; /** 外框等級 */ lv?: number }
    | { t: 'tape'; art: number }
    | { t: 'ticket'; ticket: TicketInfo }
    | { t: 'ink'; d: string; color: string; size: number; bw: number; bh: number; hl?: boolean }
)
export type ItemOf<K extends JournalKind> = Extract<JournalItem, { t: K }>
type OmitEach<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
/** 要加進手札、還沒有位置的東西 */
export type JournalDraft = OmitEach<JournalItem, keyof Base> & Partial<Base>

export interface JournalPage { id: string; name: string; paper: string; cover?: boolean; /** 這一頁是哪一天 YYYY-MM-DD */ date?: string; items: JournalItem[] }
export interface JournalBook { tripId: string; v: 1; pages: JournalPage[]; updatedAt: string }

// ---- 樣式 ----
export const JOURNAL_FONTS: { id: JournalFont; label: string; css: string; weight: number }[] = [
    { id: 'hand', label: '手寫', css: 'Tehand,Iansui,cursive', weight: 400 },
    { id: 'pen', label: '工整手寫', css: 'Iansui,cursive', weight: 400 },
    { id: 'kai', label: '楷書', css: '"LXGW WenKai TC",serif', weight: 400 },
    { id: 'round', label: '圓體', css: 'Huninn,sans-serif', weight: 400 },
    { id: 'bold', label: '粗黑', css: '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', weight: 900 },
]
export const fontOf = (id: JournalFont) => JOURNAL_FONTS.find(f => f.id === id) || JOURNAL_FONTS[0]
export const HAND = JOURNAL_FONTS[0].css

export const TEXT_COLORS = ['#2E2C29', '#B5302A', '#1F3F77', '#1F5A3F', '#C77F12', '#FFFFFF']
export const INK_COLORS = ['#B5302A', '#1F3F77', '#1F5A3F', '#2A2A2E', '#FFF4DC']
export const PEN_COLORS = ['#2E2C29', '#C23B3B', '#2B6CB0', '#2F7D4F', '#E6B422', '#E58AA0']
export const COLOR_NAMES: Record<string, string> = {
    '#2E2C29': '黑', '#B5302A': '朱紅', '#1F3F77': '藏青', '#1F5A3F': '墨綠', '#C77F12': '橘黃', '#FFFFFF': '白', '#2A2A2E': '墨黑', '#FFF4DC': '米白',
    '#C23B3B': '紅', '#2B6CB0': '藍', '#2F7D4F': '綠', '#E6B422': '黃', '#E58AA0': '粉紅',
}
export const PAPERS = [{ id: 'dot', label: '點點' }, { id: 'grid', label: '方格' }, { id: 'line', label: '橫線' }, { id: 'plain', label: '空白' }, { id: 'kraft', label: '牛皮紙' }, { id: 'night', label: '深藍' }]
export const COVERS = [
    { id: 'c-navy', label: '深藍布', color: '#2F4A6A' }, { id: 'c-red', label: '磚紅布', color: '#94432F' }, { id: 'c-must', label: '芥末黃', color: '#C4922F' },
    { id: 'c-milk', label: '奶茶色', color: '#B08D70' }, { id: 'c-ink', label: '墨黑', color: '#33353B' },
]
export const coverColor = (paper: string) => (COVERS.find(c => c.id === paper) || COVERS[0]).color
/** 封面和深藍紙：字要用淺色，印章不能用相乘 */
export const isDark = (paper: string) => paper === 'night' || paper.startsWith('c-')
/** 阿琵先不開放：等衣櫃做好，這裡改成列出衣櫃裡存的那幾套。畫的程式都留著，已經貼上去的換成貼紙（apToSticker） */
export const AP_OPEN: boolean = false
export const TAPE_COUNT = 4

// ---- 開一本新的 ----
let seq = 0
export const newId = (p = 'i') => `${p}${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`
export const place = (d: JournalDraft, x: number, y: number, s = 1, r = 0): JournalItem => ({ ...d, id: newId(), x, y, s, r }) as JournalItem
export const text = (t: string, o: Partial<ItemOf<'text'>> = {}): JournalDraft => ({ t: 'text', text: t, font: 'hand', color: '#2E2C29', size: 40, bg: '', ...o })

const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`
const dots = (iso: string) => `${Number(iso.slice(0, 4))}.${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`
const hasSpot = <T extends { lat?: number; lng?: number }>(e: T): e is T & { lat: number; lng: number } => e.lat != null && e.lng != null
const ISO = /^\d{4}-\d{2}-\d{2}$/

/** 這天最常待的城市，當頁名用 */
export function dayCity(day: Day): string {
    const n = new Map<string, number>()
    for (const e of day.events || []) {
        const c = e.category !== 'flight' && hasSpot(e) ? nearestCity(e)?.name : ''
        if (c) n.set(c, (n.get(c) || 0) + 1)
    }
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || ''
}

export interface TripLike { title: string; startDate: string; days: Day[] }

/** 新的一本：封面，加上每天一頁空白頁 */
export function newBook(tripId: string, trip: TripLike): JournalBook {
    const dated = ISO.test(trip.startDate), last = dated && trip.days.length ? dayIsoDate(trip.startDate, trip.days.length - 1) : ''
    const title = trip.title.trim() || '我的旅行', size = Math.max(44, Math.min(92, Math.floor(560 / Math.max(1, [...title].length))))
    const items = [place(text(title, { size, bg: 'label' }), 378, 240)]
    if (dated) items.push(place(text(last && last !== trip.startDate ? `${dots(trip.startDate)} – ${last.slice(0, 4) === trip.startDate.slice(0, 4) ? dots(last).slice(5) : dots(last)}` : dots(trip.startDate), { font: 'pen', color: '#FFFFFF', size: 34 }), 378, 390))
    // 封面放整趟的路線；站還沒有座標就放一張車站貼紙
    const pts = tripPoints(trip.days)
    items.push(place(pts.length > 1 ? { t: 'map', name: '整趟路線', pts, look: 'paper' } : { t: 'icon', art: 'station' }, 378, 660, pts.length > 1 ? 1.15 : 2, -3), place({ t: 'tape', art: 0 }, pts.length > 1 ? 378 : 300, pts.length > 1 ? 484 : 548, 1, pts.length > 1 ? -5 : -24))
    const pages: JournalPage[] = [{ id: newId('p'), name: '封面', cover: true, paper: 'c-navy', items }]
    trip.days.slice(0, MAX_PAGES - 1).forEach((d, i) => {
        const date = dated ? dayIsoDate(trip.startDate, i) : ''
        pages.push({ id: newId('p'), name: [date ? md(date) : `第 ${i + 1} 天`, dayCity(d)].filter(Boolean).join(' '), paper: 'dot', ...(date ? { date } : {}), items: [] })
    })
    if (pages.length < 2) pages.push({ id: newId('p'), name: '第 1 頁', paper: 'dot', items: [] })
    return { tripId, v: 1, pages, updatedAt: new Date().toISOString() }
}

/** 行程改了日期，而手札每天的頁都還是空的：照新的日期重開。已經貼過東西就不動 */
export function refreshDays(book: JournalBook, trip: TripLike): JournalBook {
    const dates = new Set(trip.days.map((_, i) => dayIsoDate(trip.startDate, i))), rest = book.pages.slice(1)
    if (rest.some(p => p.items.length) || !rest.some(p => p.date ? !dates.has(p.date) : ISO.test(trip.startDate))) return book
    return { ...book, pages: [book.pages[0], ...newBook(book.tripId, trip).pages.slice(1)] }
}

const AP_STICKER: Record<string, string> = { station: 'station', kabuto: 'castle', onsen: 'onsen', happi: 'market', taiwan: 'oldtown', sun: 'beach' }
/** 阿琵還沒開放：試用時貼上去的，原地換成一張地點貼紙 */
export function apToSticker(book: JournalBook): JournalBook {
    if (AP_OPEN || !book.pages.some(p => p.items.some(i => i.t === 'ap'))) return book
    const swap = (i: JournalItem): JournalItem => (i.t === 'ap' ? { ...i, t: 'icon', art: AP_STICKER[i.art] || 'nature', s: i.s * 1.33 } : i)
    return { ...book, pages: book.pages.map(p => ({ ...p, items: p.items.map(swap) })) }
}

/** 這本用到的照片和印章檔 */
export const usedFiles = (pages: JournalPage[]) => new Set(pages.flatMap(p => p.items).flatMap(i => (i.t === 'photo' || i.t === 'stamp' ? [i.file] : [])))

// ---- 旅途中多出來的素材 ----
/** 一樣可以放進手札的東西；key 用來記「看過了沒」 */
export interface Material { key: string; label: string; draft: JournalDraft }
export interface MaterialPhoto { key: string; url: string; by: string; mine: boolean }
export interface DayMaterials { photos: MaterialPhoto[]; notes: Material[]; places: Material[]; tickets: Material[]; routes: Material[] }

const isStop = (e: Event) => e.category !== 'flight' && e.category !== 'transport'
const minutesOf = (t?: string) => { const m = /^(\d{1,2}):(\d\d)/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null }
/** 站名太長不好看，括號裡的補充拿掉 */
const shortTitle = (s: string) => s.replace(/[（(].*?[）)]/g, '').trim() || s.trim()

/** 連在一起的同一個地方只留一個 */
function dedupe(pts: MapPoint[]): MapPoint[] {
    return pts.filter((p, i) => !i || (p.name !== pts[i - 1].name && (distanceKm(p, pts[i - 1]) ?? 1) > .06))
}
const pointsOf = (events: Event[]) => dedupe(events.filter(isStop).filter(hasSpot).map(e => ({ name: shortTitle(e.title), lat: e.lat, lng: e.lng })))

/** 整趟路線：照順序經過的城市；都在同一個城市就用每天的站 */
export function tripPoints(days: Day[]): MapPoint[] {
    const cities: MapPoint[] = []
    for (const e of days.flatMap(d => d.events || [])) {
        if (e.category === 'flight' || !hasSpot(e)) continue
        const name = nearestCity(e)?.name
        if (name && cities[cities.length - 1]?.name !== name) cities.push({ lat: e.lat, lng: e.lng, name })
    }
    // 同一個城市用同一個點，線才會回到原地
    const first = new Map<string, MapPoint>()
    cities.forEach(c => { if (!first.has(c.name)) first.set(c.name, c) })
    return first.size > 1 ? cities.map(c => first.get(c.name)!) : pointsOf(days.flatMap(d => d.events || [])).slice(0, 12)
}

const TICKET: Partial<Record<Transport['type'], TicketInfo['kind']>> = { flight: 'flight', public: 'rail', express: 'rail', ferry: 'ferry' }

/**
 * 那一天可以放的素材。只列已經發生的：那一站的時間過了、車搭了，才會出現。
 * all：還沒到的也列出來（出發前想先排版面）。
 */
export function materialsOf(input: { days: Day[]; startDate: string; index: number; diaries: DiaryEntry[]; myId: string; now: Date; all?: boolean; actual?: ActualStops }): DayMaterials {
    const { days, startDate, index, diaries, myId, now, all, actual = {} } = input
    const out: DayMaterials = { photos: [], notes: [], places: [], tickets: [], routes: [] }
    const day = days[index]
    if (!day) return out
    const date = ISO.test(startDate) ? dayIsoDate(startDate, index) : '', today = localIsoDate(now)
    const passed = (time?: string) => all || !date || date < today || (date === today && (minutesOf(time) ?? 1441) <= nowMinutes(now))
    // 按過「到了」的馬上就有；記了「沒去」的不列；沒記的照時間
    const recOf = (e: Event) => { const r = e.id ? actual[e.id] : undefined; return recorded(r) ? r : null }
    const went = (e: Event, time = e.time) => { const r = recOf(e); return r ? r.s === 'visited' : passed(time) }
    const mine = diaries.filter(e => e.date === date).sort((a, b) => Number(b.uid === myId) - Number(a.uid === myId))
    for (const e of mine) {
        for (const p of e.photos) out.photos.push({ key: `photo:${p.path || p.url.slice(-60)}`, url: p.url, by: e.name, mine: e.uid === myId })
        if (e.uid === myId && e.text) out.notes.push({ key: `note:${date}`, label: e.text, draft: text(wrapNote(e.text), { size: 34, bg: 'note' }) })
    }
    const done: Event[] = []
    for (const e of day.events || []) {
        if (!went(e)) continue
        done.push(e)
        const r = recOf(e)
        if (isStop(e) && r?.a) out.places.push({ key: `arrive:${date}:${e.id}`, label: `${r.a} 到${shortTitle(e.title)}`, draft: text(`${shortTitle(e.title)}\n${date ? `${dots(date)} ` : ''}${r.a} 到`, { font: 'round', size: 34, color: '#B5302A', bg: 'torn' }) })
        if (isStop(e)) out.places.push({ key: `place:${date}:${e.title}`, label: shortTitle(e.title), draft: text(shortTitle(e.title), { font: 'pen', size: 40, bg: 'label' }) })
    }
    for (const e of day.events || []) for (const t of e.transports || []) {
        const kind = TICKET[t.type]
        if (!kind || !went(e, t.dep || e.time)) continue
        const title = kind === 'flight' ? t.flightNo || '航班' : t.line || getTransportTitle(t)
        out.tickets.push({
            key: `ticket:${date}:${t.dep || e.time}:${title}`, label: title,
            draft: { t: 'ticket', ticket: { kind, title, from: t.depAirport || '', to: t.arrAirport || t.direction || shortTitle(e.title), dep: t.dep || e.time || '', arr: legArrival(t), date, note: t.company || '' } },
        })
    }
    // 都有記到達時間就照實際走的順序畫
    if (done.length && done.every(e => recOf(e)?.a)) done.sort((a, b) => recOf(a)!.a!.localeCompare(recOf(b)!.a!))
    const pts = pointsOf(done)
    if (pts.length) out.routes.push({ key: `route:${date || index}`, label: `${date ? md(date) : `第 ${index + 1} 天`} ${dayCity(day)}`.trim(), draft: { t: 'map', name: `${date ? md(date) : `第 ${index + 1} 天`} ${dayCity(day)}`.trim(), pts, look: 'paper' } })
    return out
}

/** 日記太長時分行，貼上去才不會是一長條 */
export function wrapNote(s: string, width = 13): string {
    if (s.includes('\n')) return s
    const out: string[] = []
    let line = ''
    for (const c of s) {
        // 標點不放在行首
        if ([...line].length >= width && !/[，。、！？；：」』）…～!?,.)]/.test(c)) { out.push(line); line = '' }
        line += c
    }
    return [...out, line].join('\n')
}

/** 自動排一頁，不用 AI：標題、照片、日記、路線、車票各挑一點，排在不同的角落 */
export function autoLayout(o: { title: string; /** 深色的紙 */ dark?: boolean; materials: DayMaterials; photos: { file: string; tall: boolean }[]; stamps: ItemOf<'stamp'>[] }): JournalItem[] {
    const { title, materials: m, photos } = o, items: JournalItem[] = []
    const photo = (p: { file: string; tall: boolean }): JournalDraft => ({ t: 'photo', file: p.file, tall: p.tall, cap: '', frame: 'pola' })
    // 半形字大約是一半寬；名字長就縮小，才不會超出紙
    const em = Math.max(2, [...title].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? .5 : 1), 0)), size = Math.min(60, Math.floor(600 / em))
    items.push(place(text(title, { size, color: o.dark ? '#FFFFFF' : '#1F3F77' }), 50 + em * size / 2, 62, 1, -2))
    const one = photos.length === 1, none = !photos.length
    if (one) items.push(place(photo(photos[0]), 420, 316, photos[0].tall ? 1 : 1.18, 3), place({ t: 'tape', art: 0 }, 425, photos[0].tall ? 142 : 132, .9, -3))
    if (photos.length > 1) items.push(place(photo(photos[0]), 200, 316, photos[0].tall ? .92 : 1, -4), place({ t: 'tape', art: 0 }, 195, 158, .8, -7), place(photo(photos[1]), 522, 330, photos[1].tall ? .92 : 1, 4), place({ t: 'tape', art: 1 }, 532, 174, .8, 8))
    const route = m.routes[0], note = m.notes[0]
    if (route) items.push(place(route.draft, none ? 360 : 202, none ? 320 : 664, none ? 1.35 : .84, -3))
    if (note?.draft.t === 'text') {
        // 便條的大小照字數算，放得進旁邊的空位才不會蓋住地圖
        const lines = note.draft.text.split('\n'), nw = Math.max(...lines.map(l => [...l].length)) * 35 + 48, nh = lines.length * 47 + 44, [w, h] = route && !none ? [304, 210] : [600, 200]
        items.push(place(note.draft, route && !none ? 542 : 360, route ? (none ? 690 : 650) : none ? 300 : 650, Math.min(1, w / nw, h / nh), 2))
    }
    if (photos[2]) items.push(place(photo(photos[2]), 200, 868, .5, 4))
    else if (m.tickets[0]) items.push(place(m.tickets[0].draft, 210, 868, .8, 3))
    if (o.stamps[0]) items.push(place(o.stamps[0], 612, 108, .72, -10))
    else if (m.places[0]) items.push(place({ ...m.places[0].draft }, none ? 200 : 560, none ? 566 : 516, .62, -2))
    if (m.tickets[1]) items.push(place(m.tickets[1].draft, photos[2] ? 520 : 540, 872, .74, -4))
    else if (m.places.length > 1) items.push(place(m.places[m.places.length - 1].draft, 540, 860, .62, 3))
    return items
}

// ---- 手寫筆跡 ----
const f1 = (v: number) => Math.round(v * 10) / 10
/** 手指經過的點接成順的曲線 */
export function strokePath(p: [number, number][]): string {
    if (!p.length) return ''
    if (p.length < 3) return `M${f1(p[0][0])} ${f1(p[0][1])}L${f1(p[p.length - 1][0] + .1)} ${f1(p[p.length - 1][1] + .1)}`
    let d = `M${f1(p[0][0])} ${f1(p[0][1])}`
    for (let i = 1; i < p.length - 1; i++) d += `Q${f1(p[i][0])} ${f1(p[i][1])} ${f1((p[i][0] + p[i + 1][0]) / 2)} ${f1((p[i][1] + p[i + 1][1]) / 2)}`
    const l = p[p.length - 1]
    return `${d}L${f1(l[0])} ${f1(l[1])}`
}
/** 拉長時把路徑的座標跟著拉（只有 M、Q、L，數字一定是 x、y 輪流） */
export const scalePath = (d: string, kx: number, ky: number) => { let n = 0; return d.replace(/-?\d+(?:\.\d+)?/g, v => String(f1(Number(v) * (n++ % 2 ? ky : kx)))) }
export function inkFrom(p: [number, number][], color: string, size: number, hl: boolean): JournalItem {
    const X = p.map(q => q[0]), Y = p.map(q => q[1])
    const x0 = Math.min(...X) - size, x1 = Math.max(...X) + size, y0 = Math.min(...Y) - size, y1 = Math.max(...Y) + size, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    return place({ t: 'ink', d: strokePath(p.map(q => [q[0] - cx, q[1] - cy])), color, size, bw: Math.round(x1 - x0), bh: Math.round(y1 - y0), ...(hl ? { hl } : {}) }, cx, cy)
}

// ---- 拉長 ----
/** 哪些可以單獨拉長；阿琵、印章、車票、收集貼紙拉了會變形 */
export const STRETCH: Partial<Record<JournalKind, 'xy' | 'x'>> = { tape: 'xy', photo: 'xy', map: 'xy', icon: 'xy', ink: 'xy', text: 'x' }
export const MIN_SIZE: Partial<Record<JournalKind, [number, number]>> = { tape: [36, 14], photo: [90, 70], map: [120, 90], icon: [70, 70], ink: [8, 8], text: [70, 0] }
/** 目前的寬高（不含相框和縮放）；文字的寬要量畫面，用 measured 給 */
export function sizeOf(i: JournalItem, measured = 200): [number, number] {
    const d: [number, number] = i.t === 'tape' ? [190, 44] : i.t === 'photo' ? (i.tall ? [225, 285] : [300, 225]) : i.t === 'map' ? [400, 300] : i.t === 'icon' ? [120, 120] : i.t === 'badge' ? stickerSize(i.art) : i.t === 'ink' ? [i.bw, i.bh] : i.t === 'ticket' ? [420, 190] : i.t === 'stamp' ? [230, 230] : [measured, 0]
    return [i.w ?? d[0], i.h ?? d[1]]
}

/** 圖層清單上的名字 */
export function itemLabel(i: JournalItem, artName: (t: 'ap' | 'icon', k: string) => string): string {
    switch (i.t) {
        case 'photo': return i.cap || '照片'
        case 'text': return (i.text || '文字').split('\n')[0].slice(0, 12)
        case 'stamp': return `印章 ${i.name}`.trim()
        case 'map': return `地圖 ${i.name}`
        case 'ap': return artName('ap', i.art)
        case 'icon': return `貼紙 ${artName('icon', i.art)}`
        case 'badge': return `貼紙 ${i.name}`
        case 'tape': return '紙膠帶'
        case 'ticket': return `車票 ${i.ticket.title}`
        case 'ink': return i.hl ? '螢光筆' : '手寫筆跡'
    }
}
