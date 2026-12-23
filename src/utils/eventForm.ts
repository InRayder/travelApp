/**
 * 編輯行程表單（EditEventModal）用的純邏輯。
 * 不依賴 Vue 或 store，方便單獨測試。
 */
import type { Currency, Day, Event, Transport } from '../stores/types'
import { addMinutes, diffMinutes, parseTime, stringifyTime } from './time'

export const createEmptyStayInfo = (): NonNullable<Event['stayInfo']> => ({
    startDate: '', endDate: '', checkIn: '', checkOut: '', notes: ''
})

export const createEmptyTransport = (type: Transport['type'] = 'public'): Transport => ({
    type, line: '', company: '', direction: '', dep: '', cost: 0
})

/** 新增行程時的空白表單（預設帶一段大眾運輸交通） */
export function createEmptyEventForm(currency: string): Event {
    return {
        id: '',
        category: 'fun',
        title: '',
        location: '',
        time: '',
        endTime: '',
        cost: 0,
        notes: '',
        linkedGuide: undefined,
        transports: [createEmptyTransport()],
        discounts: [],
        stayInfo: createEmptyStayInfo(),
        currency,
        lat: undefined,
        lng: undefined,
        duration: undefined,
        link: '',
        ticketLink: '',
        bookingLink: ''
    }
}

/** 把既有行程轉成可編輯的表單：深拷貝、遷移舊欄位、補齊預設值 */
export function prepareEventForm(source: Event, defaultCurrency: string): Event {
    const raw = JSON.parse(JSON.stringify(source))

    let transports: Transport[] = raw.transports || []
    if (raw.transport && transports.length === 0) {
        transports = [raw.transport]
    }
    // 交通與航班類別至少要有一段交通可以編輯
    if ((raw.category === 'transport' || raw.category === 'flight') && transports.length === 0) {
        transports = [createEmptyTransport(raw.category === 'flight' ? 'flight' : 'public')]
    }

    return {
        ...raw,
        cost: raw.cost || 0,
        currency: raw.currency || defaultCurrency,
        lat: raw.lat || undefined,
        transports,
        discounts: raw.discounts || [],
        stayInfo: raw.stayInfo || createEmptyStayInfo(),
        linkedGuide: raw.linkedGuide || undefined
    }
}

/** 所有交通段的費用加總 */
export const sumTransportCost = (transports: Transport[] = []): number =>
    transports.reduce((sum, t) => sum + (t.cost || 0), 0)

/** 依出發時間與抵達時間算出交通時長；抵達早於出發時視為隔天抵達 */
export function calcTransportDuration(dep: string, arr: string): number {
    const diff = diffMinutes(dep, arr)
    return diff >= 0 ? diff : diff + 24 * 60
}

export interface PreviousStop {
    location: string
    time: string
}

/**
 * 找出某個行程的「上一站」。
 * 新增時排在 insertIndex 的位置，沒給就當作排在當天最後；當天找不到上一站時往前一天的最後一個行程找。
 */
export function findPreviousEvent(days: Day[], dayIndex: number, isAdding: boolean, eventId?: string, insertIndex?: number): Event | null {
    const events = days[dayIndex]?.events || []
    const position = isAdding ? (insertIndex ?? events.length) : events.findIndex(e => e.id === eventId)

    if (position > 0) return events[position - 1] || null
    if (dayIndex > 0) {
        const prevDayEvents = days[dayIndex - 1]?.events || []
        return prevDayEvents[prevDayEvents.length - 1] || null
    }
    return null
}

/** 上一站的地點與離開時間，供 AI 推薦交通使用 */
export function findPreviousStop(days: Day[], dayIndex: number, isAdding: boolean, eventId?: string, insertIndex?: number): PreviousStop | null {
    const prev = findPreviousEvent(days, dayIndex, isAdding, eventId, insertIndex)
    if (!prev || !prev.location) return null
    return { location: prev.location, time: prev.endTime || prev.time }
}

/** 從 Google Maps 連結解析經緯度，支援 @lat,lng、search/、query=、!3d!4d 等格式 */
export function parseLatLngFromMapsUrl(url: string): { lat: number, lng: number } | null {
    if (!url) return null
    const patterns = [
        /@(-?\d+\.\d+),(-?\d+\.\d+)/,
        /search\/(-?\d+\.\d+),(-?\d+\.\d+)/,
        /query=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/
    ]
    for (const pattern of patterns) {
        const match = url.match(pattern)
        if (match) return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) }
    }
    return null
}

export const getGoogleMapSearchLink = (query: string) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

/** AI 回傳的交通段（欄位都可能缺漏） */
export interface AiTransportSegment {
    type: Transport['type']
    duration?: number
    cost?: number
    line?: string
    trainNumber?: string
    company?: string
    direction?: string
    platform?: string
    note?: string
    dep?: string
    arr?: string
}

export interface AiTransportSuggestion extends Partial<AiTransportSegment> {
    segments?: AiTransportSegment[]
    reasoning?: string
}

/**
 * 用前後段把缺的時間補齊（回傳新陣列，已經有的時間不動）：
 * - 出發、抵達、分鐘數有其中兩個就算出第三個
 * - 下車後接著走路：走路的出發時間就是下車時間，反過來也一樣
 * 上車時間不用前一段的抵達時間猜，因為中間可能要等車。
 */
export function fillSegmentTimes<T extends Pick<AiTransportSegment, 'type' | 'dep' | 'arr' | 'duration'>>(segments: T[]): T[] {
    const list = segments.map(s => ({ ...s }))
    const DAY = 24 * 60
    const shift = (time: string, minutes: number) => stringifyTime((((parseTime(time) + minutes) % DAY) + DAY) % DAY)
    // 一次補一格，補到沒有東西可補；每次都從最可靠的（同一段自己算）開始
    const fillOne = (): boolean => {
        for (const s of list) {
            if (s.dep && s.duration && !s.arr) { s.arr = shift(s.dep, s.duration); return true }
            if (s.arr && s.duration && !s.dep) { s.dep = shift(s.arr, -s.duration); return true }
            if (s.dep && s.arr && s.duration == null) { s.duration = calcTransportDuration(s.dep, s.arr); return true }
        }
        for (let i = 1; i < list.length; i++) {
            const prev = list[i - 1], cur = list[i]
            if (cur.type !== 'walk') continue
            if (cur.dep && !prev.arr) { prev.arr = cur.dep; return true }
            if (prev.arr && !cur.dep) { cur.dep = prev.arr; return true }
        }
        return false
    }
    while (fillOne());
    return list
}

/**
 * 把 AI 推薦的交通套用到表單：
 * - 有 segments 時取代第 index 段並插入後續轉乘段
 * - 只有單段欄位時就地更新第 index 段
 * 缺的時間用前後段補算。會直接修改 transports。
 */
export function applyAiTransportSuggestion(transports: Transport[], index: number, data: AiTransportSuggestion): void {
    if (Array.isArray(data.segments) && data.segments.length > 0) {
        const newSegments: Transport[] = fillSegmentTimes(data.segments).map(seg => {
            return {
                type: seg.type,
                duration: seg.duration,
                cost: seg.cost,
                line: seg.line || '',
                trainNumber: seg.trainNumber || '',
                company: seg.company || '',
                direction: seg.direction || '',
                ...(seg.platform ? { platform: seg.platform } : {}),
                note: seg.note || '',
                dep: seg.dep || '',
                arr: seg.arr || '',
                passId: undefined
            }
        })
        transports.splice(index, 1, ...newSegments)
        return
    }

    if (data.type && transports[index]) {
        const t = transports[index]
        t.type = data.type
        t.duration = data.duration
        t.cost = data.cost
        if (data.line) t.line = data.line
        if (data.trainNumber) t.trainNumber = data.trainNumber
        if (data.company) t.company = data.company
        if (data.direction) t.direction = data.direction
        if (data.note) t.note = data.note
        if (data.dep) t.dep = data.dep
        if (data.arr) t.arr = data.arr
        if (t.dep && t.duration && !t.arr) t.arr = addMinutes(t.dep, t.duration)
    }
}

/** 金額顯示格式，例如 `¥ 1,200` */
export function formatMoney(value: number | undefined | null, symbol = '¥'): string {
    if (value == null) return ''
    return `${symbol} ${Number(value).toLocaleString()}`
}

/** 從使用者輸入的字串取出數字（忽略符號與千分位），無法解析時為 0 */
export function parseMoneyInput(input: string): number {
    if (!input) return 0
    const num = parseFloat(input.replace(/[^\d.]/g, ''))
    return isNaN(num) ? 0 : num
}

/**
 * 幣別換算。rate 皆以日圓為基準（1 JPY = rate 單位該幣別），
 * 所以先除以來源匯率換成日圓，再乘上目標匯率。
 */
export function convertAmount(amount: number, from: string, to: string, currencies: Record<string, Currency>): number {
    const fromRate = currencies[from]?.rate || 1
    const toRate = currencies[to]?.rate || 1
    return (amount / fromRate) * toRate
}
