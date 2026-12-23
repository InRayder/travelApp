/**
 * AI 排行程前先填「已經訂好的」：去回程航班、每晚住哪、其他已訂（票券、餐廳）。
 * 排行程時當作固定點：第一天依抵達時間開始、最後一天依起飛時間收尾、每晚住已訂的飯店，
 * 航班和入住事件由程式直接放進行程（不靠 AI 抄），AI 只排中間。
 * 也可以貼訂單文字或上傳截圖讓 AI 幫忙填。
 */
import { Type, generateJson, generateJsonFromImage, type AiCallConfig, type AiImage, type Schema } from './geminiClient'
import type { Event } from '../stores/types'

export interface BookedFlight {
    flightNo: string
    /** 出發機場代碼或名稱 */
    from: string
    to: string
    /** YYYY-MM-DD */
    date: string
    /** HH:MM 起飛（當地時間） */
    dep: string
    /** HH:MM 抵達（當地時間） */
    arr: string
}

export interface BookedStay {
    name: string
    /** 入住日 YYYY-MM-DD */
    checkIn: string
    /** 退房日 YYYY-MM-DD */
    checkOut: string
    address?: string
    /** 入住時間 HH:MM */
    checkInTime?: string
    checkOutTime?: string
    notes?: string
}

export interface Booked {
    outbound: BookedFlight | null
    inbound: BookedFlight | null
    stays: BookedStay[]
    /** 其他已訂：周遊券、餐廳、門票…（自由文字） */
    other: string
}

export const emptyFlight = (date = ''): BookedFlight => ({ flightNo: '', from: '', to: '', date, dep: '', arr: '' })
export const emptyStay = (checkIn = '', checkOut = ''): BookedStay => ({ name: '', checkIn, checkOut })
export const emptyBooked = (): Booked => ({ outbound: null, inbound: null, stays: [], other: '' })

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const fixTime = (t: unknown) => {
    const m = HHMM.exec(String(t ?? '').trim())
    return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}
const fixDate = (d: unknown) => {
    const s = String(d ?? '').trim().replace(/\//g, '-')
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
    return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''
}
const str = (v: unknown, max = 120) => String(v ?? '').trim().slice(0, max)

/** 航班要有日期和至少一個時間才算填了 */
export const flightFilled = (f: BookedFlight | null): f is BookedFlight => !!f && DATE.test(f.date) && (!!fixTime(f.dep) || !!fixTime(f.arr))
export const stayFilled = (s: BookedStay) => !!s.name.trim() && DATE.test(s.checkIn) && DATE.test(s.checkOut) && s.checkOut > s.checkIn

export function hasBooked(b?: Booked | null): boolean {
    return !!b && (flightFilled(b.outbound) || flightFilled(b.inbound) || b.stays.some(stayFilled) || !!b.other.trim())
}

/** 這一晚（date 當晚）住哪：入住日 ≤ date < 退房日 */
export function stayOnNight(b: Booked | undefined, date: string): BookedStay | null {
    return b?.stays.find(s => stayFilled(s) && s.checkIn <= date && date < s.checkOut) || null
}

const flightText = (f: BookedFlight) => `${f.flightNo || '航班'} ${f.from || '?'}→${f.to || '?'}，${f.date} ${f.dep || '?'} 起飛、${f.arr || '?'} 抵達`

/** 給 AI 的「已訂好」說明 */
export function bookedBrief(b?: Booked | null): string {
    if (!b || !hasBooked(b)) return ''
    const lines: string[] = []
    if (flightFilled(b.outbound)) lines.push(`去程：${flightText(b.outbound)}（當地時間）`)
    if (flightFilled(b.inbound)) lines.push(`回程：${flightText(b.inbound)}（當地時間）`)
    for (const s of b.stays.filter(stayFilled)) lines.push(`住宿：${s.checkIn} 入住、${s.checkOut} 退房「${s.name}」${s.address ? `（${s.address}）` : ''}`)
    if (b.other.trim()) lines.push(`其他已訂：${b.other.trim().slice(0, 300)}`)
    return `已經訂好的（固定，不要改，行程要配合）：\n${lines.map(l => `- ${l}`).join('\n')}`
}

const addMin = (t: string, m: number) => {
    const [h, mm] = t.split(':').map(Number)
    const v = Math.min(23 * 60 + 59, Math.max(0, h * 60 + mm + m))
    return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}
const minutesBetween = (a: string, b: string) => {
    const [h1, m1] = a.split(':').map(Number)
    const [h2, m2] = b.split(':').map(Number)
    const d = h2 * 60 + m2 - (h1 * 60 + m1)
    return d > 0 ? d : 0
}

function flightEvent(f: BookedFlight, kind: 'out' | 'in'): Event {
    const dep = fixTime(f.dep)
    const arr = fixTime(f.arr)
    const label = `${f.from || '?'} → ${f.to || '?'}`
    const dur = dep && arr ? minutesBetween(dep, arr) : 0
    return {
        id: crypto.randomUUID(),
        title: kind === 'out' ? `抵達 ${f.to || '目的地'}` : `搭機返程（${f.to || '回程'}）`,
        location: kind === 'out' ? `${f.to} 機場` : `${f.from} 機場`,
        category: 'flight',
        time: dep || arr,
        ...(dep && arr && arr > dep ? { endTime: arr } : {}),
        cost: 0,
        notes: `${f.flightNo ? `${f.flightNo} ` : ''}${label}${kind === 'in' ? '，起飛前 2 小時到機場' : ''}（已訂）`,
        transports: [{ type: 'flight', ...(f.flightNo ? { flightNo: f.flightNo } : {}), depAirport: f.from, arrAirport: f.to, ...(dep ? { dep } : {}), ...(arr ? { arr } : {}), ...(dur ? { duration: dur } : {}) }],
        booking: { status: 'booked' },
    }
}

function stayEvent(s: BookedStay, time: string): Event {
    const nights = Math.max(1, Math.round((new Date(s.checkOut).getTime() - new Date(s.checkIn).getTime()) / 86400000))
    return {
        id: crypto.randomUUID(),
        title: s.name.trim(),
        location: s.address?.trim() || s.name.trim(),
        category: 'stay',
        time,
        cost: 0,
        notes: `已訂，住 ${nights} 晚`,
        booking: { status: 'booked' },
        stayInfo: {
            startDate: s.checkIn,
            endDate: s.checkOut,
            checkIn: fixTime(s.checkInTime) || '15:00',
            checkOut: fixTime(s.checkOutTime) || '11:00',
            ...(s.notes?.trim() ? { notes: s.notes.trim() } : {}),
        },
    }
}

export interface DayFixed {
    /** 程式直接放進這天的事件（航班、入住） */
    events: Event[]
    /** 給 AI 的限制說明 */
    rules: string[]
    /** AI 不要再輸出的類別 */
    skip: ('flight' | 'stay')[]
}

/** 某一天的固定點 */
export function fixedForDay(b: Booked | undefined, date: string): DayFixed {
    const out: DayFixed = { events: [], rules: [], skip: [] }
    if (!b) return out
    if (flightFilled(b.outbound) && b.outbound.date === date) {
        out.events.push(flightEvent(b.outbound, 'out'))
        out.skip.push('flight')
        const arr = fixTime(b.outbound.arr) || fixTime(b.outbound.dep)
        out.rules.push(`這天搭 ${b.outbound.flightNo || '飛機'} ${arr ? `${arr} 抵達 ${b.outbound.to}` : `抵達 ${b.outbound.to}`}，入境、領行李約 1 小時，第一站從 ${arr ? addMin(arr, 60) : '抵達後'} 之後開始，第一站附上從機場出發的交通。`)
    }
    if (flightFilled(b.inbound) && b.inbound.date === date) {
        out.events.push(flightEvent(b.inbound, 'in'))
        out.skip.push('flight')
        const dep = fixTime(b.inbound.dep)
        out.rules.push(`這天搭 ${b.inbound.flightNo || '飛機'} ${dep ? `${dep} 從 ${b.inbound.from} 起飛` : `從 ${b.inbound.from} 起飛`}，${dep ? `${addMin(dep, -120)} 前要到機場` : '要提早到機場'}，最後一站排「前往機場」並附交通，之後不要再排。`)
    }
    const checkIn = b.stays.find(s => stayFilled(s) && s.checkIn === date)
    if (checkIn) {
        out.events.push(stayEvent(checkIn, fixTime(checkIn.checkInTime) || '15:00'))
        out.skip.push('stay')
        out.rules.push(`今晚入住已訂的「${checkIn.name}」${checkIn.address ? `（${checkIn.address}）` : ''}，晚上的行程要在它附近或順路；不用輸出 stay 事件。`)
    } else {
        const night = stayOnNight(b, date)
        if (night) {
            out.skip.push('stay')
            out.rules.push(`今晚續住「${night.name}」，早上從那裡出發、晚上回那裡；不用輸出 stay 事件。`)
        }
    }
    const prev = stayOnNight(b, addDaysIso(date, -1))
    if (prev && !out.rules.some(r => r.includes(prev.name))) out.rules.push(`早上從「${prev.name}」出發${prev.checkOut === date ? `（今天退房 ${fixTime(prev.checkOutTime) || '11:00'}）` : ''}。`)
    return out
}

export function addDaysIso(iso: string, n: number): string {
    const d = new Date(iso + 'T00:00:00')
    if (Number.isNaN(d.getTime())) return ''
    d.setDate(d.getDate() + n)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** AI 排的事件 + 固定事件：去掉 AI 重複排的航班／住宿，回程日把起飛後的行程拿掉 */
export function mergeFixed(aiEvents: Event[], fixed: DayFixed, b?: Booked, date?: string): Event[] {
    let list = aiEvents.filter(e => !fixed.skip.includes(e.category as 'flight' | 'stay'))
    if (b && date && flightFilled(b.inbound) && b.inbound.date === date) {
        const dep = fixTime(b.inbound.dep)
        if (dep) list = list.filter(e => e.time < dep)
    }
    // 入住排在當天 AI 行程之後（晚餐吃完再 check-in）
    const last = list.reduce((m, e) => ((e.endTime || e.time) > m ? (e.endTime || e.time) : m), '')
    const fixedEvents = fixed.events.map(e => (e.category === 'stay' ? { ...e, time: last ? addMin(last, 30) : (e.stayInfo?.checkIn || '15:00') } : e))
    return [...list, ...fixedEvents].sort((x, y) => x.time.localeCompare(y.time))
}

// ---------- 貼訂單／截圖讓 AI 讀 ----------

const FLIGHT_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        flightNo: { type: Type.STRING },
        from: { type: Type.STRING, description: '出發機場 IATA 代碼，例如 TPE' },
        to: { type: Type.STRING, description: '抵達機場 IATA 代碼，例如 FUK' },
        date: { type: Type.STRING, description: '起飛日期 YYYY-MM-DD' },
        dep: { type: Type.STRING, description: '起飛時間 HH:MM（出發地當地時間）' },
        arr: { type: Type.STRING, description: '抵達時間 HH:MM（抵達地當地時間）' },
    },
    required: ['flightNo', 'from', 'to', 'date', 'dep', 'arr'],
}

const BOOKING_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        flights: { type: Type.ARRAY, items: FLIGHT_SCHEMA, description: '所有航班，依時間排序' },
        stays: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING, description: '飯店名稱' },
                    checkIn: { type: Type.STRING, description: '入住日 YYYY-MM-DD' },
                    checkOut: { type: Type.STRING, description: '退房日 YYYY-MM-DD' },
                    address: { type: Type.STRING },
                    checkInTime: { type: Type.STRING, description: 'HH:MM，沒寫留空' },
                    checkOutTime: { type: Type.STRING, description: 'HH:MM，沒寫留空' },
                    notes: { type: Type.STRING, description: '訂房代號、房型、含早餐等' },
                },
                required: ['name', 'checkIn', 'checkOut'],
            },
        },
        other: { type: Type.STRING, description: '其他已訂的東西（票券、餐廳、租車），一行一項；沒有留空' },
    },
    required: ['flights', 'stays', 'other'],
}

export interface ParsedBooking {
    flights: BookedFlight[]
    stays: BookedStay[]
    other: string
}

export function normalizeParsed(raw: any): ParsedBooking {
    const flights = (Array.isArray(raw?.flights) ? raw.flights : [])
        .map((f: any) => ({ flightNo: str(f?.flightNo, 12).toUpperCase(), from: str(f?.from, 40), to: str(f?.to, 40), date: fixDate(f?.date), dep: fixTime(f?.dep), arr: fixTime(f?.arr) }))
        .filter(flightFilled)
        .sort((a: BookedFlight, b: BookedFlight) => (a.date + a.dep).localeCompare(b.date + b.dep))
    const stays = (Array.isArray(raw?.stays) ? raw.stays : [])
        .map((s: any) => {
            const st: BookedStay = { name: str(s?.name, 80), checkIn: fixDate(s?.checkIn), checkOut: fixDate(s?.checkOut) }
            const addr = str(s?.address, 120)
            if (addr) st.address = addr
            if (fixTime(s?.checkInTime)) st.checkInTime = fixTime(s.checkInTime)
            if (fixTime(s?.checkOutTime)) st.checkOutTime = fixTime(s.checkOutTime)
            const notes = str(s?.notes, 200)
            if (notes) st.notes = notes
            return st
        })
        .filter(stayFilled)
    return { flights, stays, other: str(raw?.other, 400) }
}

/** 把讀到的訂單併進已填的：第一班當去程、最後一班當回程，飯店同名同日不重複 */
export function mergeParsed(b: Booked, p: ParsedBooking): Booked {
    const next: Booked = { ...b, stays: [...b.stays.filter(stayFilled)] }
    if (p.flights.length) {
        next.outbound = p.flights[0]
        if (p.flights.length > 1) next.inbound = p.flights[p.flights.length - 1]
    }
    for (const s of p.stays) if (!next.stays.some(x => x.name === s.name && x.checkIn === s.checkIn)) next.stays.push(s)
    next.stays.sort((a, c) => a.checkIn.localeCompare(c.checkIn))
    if (p.other) next.other = [b.other.trim(), p.other].filter(Boolean).join('\n')
    return next
}

export async function parseBookings(input: { text?: string; image?: AiImage }, ctx: { config?: AiCallConfig | null; year: number; signal?: AbortSignal }): Promise<ParsedBooking> {
    const prompt = [
        '這是旅客的機票、訂房或其他預訂的確認信／截圖。請讀出所有航班、住宿和其他已訂的東西。',
        `沒寫年份的日期用 ${ctx.year} 年。時間一律 24 小時制、各自當地時間。讀不到的欄位留空，不要編。`,
        input.text ? `\n內容：\n${input.text.slice(0, 6000)}` : '',
    ].join('\n')
    const raw = input.image
        ? await generateJsonFromImage<any>({ config: ctx.config, prompt, image: input.image, schema: BOOKING_SCHEMA, signal: ctx.signal, timeoutMs: 45_000 })
        : await generateJson<any>({ config: ctx.config, prompt, schema: BOOKING_SCHEMA, useSearch: false, signal: ctx.signal, timeoutMs: 45_000 })
    return normalizeParsed(raw)
}
