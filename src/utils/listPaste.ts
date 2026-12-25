/**
 * 讀使用者貼上的清單（備忘錄、聊天記錄）：一行一站，日期那行分天。
 * 只看文字規則，不連網路、不用 AI；讀錯的在畫面上改。
 */
import { dayIsoDate } from './today'

export type ListKind = 'fun' | 'food' | 'shop' | 'stay' | 'transport'
export interface ListItem {
    name: string
    kind: ListKind
    /** 第幾天（0 起算）；沒寫日期就是 null，之後自動分 */
    day: number | null
    /** 幾點到，當天第幾分鐘 */
    at?: number
    /** 停留幾分鐘 */
    min?: number
    cost?: number
}
export interface ParsedList {
    items: ListItem[]
    /** 清單裡最早的日期 YYYY-MM-DD */
    startDate?: string
    /** 寫到第幾天 */
    days: number
}

export const LIST_KINDS: { id: ListKind; label: string }[] = [
    { id: 'fun', label: '景點' }, { id: 'food', label: '吃' }, { id: 'shop', label: '逛街' }, { id: 'stay', label: '住宿' }, { id: 'transport', label: '交通' },
]
const MAX_ITEMS = 80

export function guessListKind(name: string): ListKind {
    if (/(飯店|酒店|旅館|民宿|check.?in|入住|退房|ホテル|旅館|\bhotel\b|\bhostel\b|\binn\b)/i.test(name)) return 'stay'
    if (/(機場|空港|航班|班機|新幹線|搭車|搭船|轉車|\bflight\b|\bairport\b|→)/i.test(name)) return 'transport'
    if (/(早餐|午餐|晚餐|宵夜|餐廳|食堂|居酒屋|屋台|拉麵|烏龍|烏冬|蕎麥|壽司|燒肉|咖哩|火鍋|[^\s]鍋|丼|串燒|咖啡|甜點|鬆餅|蛋糕|小吃|夜市|市場|吃|ラーメン|うどん|寿司|鮨|焼肉|焼鳥|とんかつ|カレー|珈琲|喫茶|美食|\bcafe\b|\bcoffee\b|\bbakery\b|\bramen\b|\bsushi\b|\brestaurant\b)/i.test(name)) return 'food'
    if (/(百貨|商店|購物|商場|地下街|運河城|藥妝|唐吉|outlet|逛街|\bmall\b|\bshop)/i.test(name)) return 'shop'
    return 'fun'
}

/** 全形數字、冒號轉半形，拿掉項目符號 */
const clean = (line: string) => line.normalize('NFKC').replace(/https?:\/\/\S+/g, '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').replace(/^[\s\-*•●・·○◎☐☑✓✔□■▪▸►>]+/, '').replace(/^(?:\d{1,2}[.、)]|\(\d{1,2}\)|[①-⑳])\s*(?!\d)/, '').trim()

const CJK_NUM = '一二三四五六七八九十'
const WEEKDAY = '\\s*(?:\\(?(?:星期|週|周|禮拜)?[一二三四五六日天月火水木金土]\\)?(?=$|[\\s:]))?'
// 不用 lookbehind：舊版 Safari 會整個檔案讀不進來
const FULL_DATE = new RegExp(`^(20\\d{2})[/.\\-年](\\d{1,2})[/.\\-月](\\d{1,2})日?(?!\\d)${WEEKDAY}[\\s:]*`)
const SHORT_DATE = new RegExp(`^()(\\d{1,2})[/月](\\d{1,2})日?(?!\\d)${WEEKDAY}[\\s:]*`)
const readDate = (s: string) => {
    const m = FULL_DATE.exec(s) || SHORT_DATE.exec(s)
    return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31 ? m : null
}
const DAY_RE = new RegExp(`^(?:day\\s*(\\d{1,2})|d(\\d{1,2})(?=$|[\\s:(])|第\\s*(\\d{1,2}|[${CJK_NUM}])\\s*天)${WEEKDAY}[\\s:]*`, 'i')

function takeTime(s: string): { rest: string; at?: number; min?: number } {
    const m = /(?:^|[^\d:])?(上午|早上|凌晨|中午|下午|傍晚|晚上|am|pm)?\s*([01]?\d|2[0-3])(?::([0-5]\d)|點(半|[0-5]?\d分?)?)\s*(am|pm)?(?:\s*(?:-|~|–|到|至)\s*([01]?\d|2[0-3])(?::([0-5]\d)|點(半|[0-5]?\d分?)?))?/i.exec(s)
    if (!m) return { rest: s }
    const mins = (h: string, c?: string, d?: string) => Number(h) * 60 + (c ? Number(c) : d === '半' ? 30 : d ? parseInt(d) : 0)
    let at = mins(m[2], m[3], m[4])
    if (/(中午|下午|傍晚|晚上|pm)/i.test(`${m[1] || ''}${m[5] || ''}`) && at < 720) at += 720
    let end = m[6] ? mins(m[6], m[7], m[8]) : undefined
    if (end !== undefined && end < at) end += 720
    const min = end !== undefined && end > at && end - at <= 720 ? end - at : undefined
    return { rest: s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length), at, ...(min ? { min } : {}) }
}
function takeStay(s: string): { rest: string; min?: number } {
    let min = 0
    let rest = s.replace(/(?:停留|待|約|大約)*\s*(\d+(?:\.\d+)?|半|[一二兩三四五六])\s*(?:個)?\s*(?:小時|鐘頭|hours?|hrs?|h)(半)?(?![a-z])/i, (_m, h, half) => {
        min += (h === '半' ? .5 : h === '兩' ? 2 : /\d/.test(h) ? Number(h) : CJK_NUM.indexOf(h) + 1) * 60 + (half ? 30 : 0)
        return ' '
    })
    rest = rest.replace(/(?:停留|待|約|大約)*\s*(\d{1,3})\s*(?:分鐘|分|mins?)(?![a-z])/i, (_m, h) => { min += Number(h); return ' ' })
    return { rest, ...(min ? { min: Math.min(720, Math.round(min)) } : {}) }
}
function takeCost(s: string): { rest: string; cost?: number } {
    const m = /(?:(?:¥|\$|NT\$?|JPY|TWD|約)\s*(\d{1,3}(?:,\d{3})+|\d{2,7})|(\d{1,3}(?:,\d{3})+|\d{2,7})\s*(?:円|日圓|日幣|日元|元|圓|yen)|\s(\d{3,6}))\s*(?:\/人|每人)?\s*$/i.exec(s)
    if (!m) return { rest: s }
    return { rest: s.slice(0, m.index), cost: Number((m[1] || m[2] || m[3]).replace(/,/g, '')) }
}

/** today：清單只寫月日時，用來判斷是今年還是明年 */
export function parseList(text: string, today: string): ParsedList {
    const rows: { date?: string; dayNo?: number; body: string }[] = []
    let cur: { date?: string; dayNo?: number } = {}
    for (const raw of text.split(/\r?\n/)) {
        let line = clean(raw)
        if (!line) continue
        const d = readDate(line)
        const n = d ? null : DAY_RE.exec(line)
        if (d) {
            const md = `${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}`
            const y = Number(today.slice(0, 4))
            cur = { date: d[1] ? `${d[1]}-${md}` : `${md < today.slice(5) ? y + 1 : y}-${md}` }
            line = line.slice(d[0].length).trim()
        } else if (n) {
            const v = n[1] || n[2] || n[3]
            cur = { dayNo: /\d/.test(v) ? Number(v) : CJK_NUM.indexOf(v) + 1 }
            line = clean(line.slice(n[0].length))
            // 「Day 1 3/12」：日期也寫了
            const both = readDate(line)
            if (both) line = line.slice(both[0].length).trim()
        }
        rows.push({ ...cur, body: line })
    }
    const dates = rows.map(r => r.date).filter((x): x is string => !!x).sort()
    const startDate = dates[0]
    const dayOf = (r: { date?: string; dayNo?: number }): number | null => {
        if (r.dayNo) return r.dayNo - 1
        if (!r.date || !startDate) return null
        for (let i = 0; i < 31; i++) if (dayIsoDate(startDate, i) === r.date) return i
        return null
    }
    const items: ListItem[] = []
    let days = 0
    for (const r of rows) {
        const day = dayOf(r)
        if (day !== null) days = Math.max(days, day + 1)
        if (!r.body || items.length >= MAX_ITEMS) continue
        const t = takeTime(r.body), s = takeStay(t.rest), c = takeCost(s.rest)
        const name = c.rest.replace(/[(（]\s*[)）]/g, '').replace(/\s+/g, ' ').replace(/^[\s,，、:;\-~]+|[\s,，、:;\-~]+$/g, '').slice(0, 60)
        if (!name || !/[\p{L}]/u.test(name)) continue
        const min = s.min ?? t.min, kind = guessListKind(name)
        // 「Hotel Hakata check in」：入住、退房不是飯店名字的一部分
        const hotel = kind === 'stay' ? name.replace(/\s*(check.?(in|out)|辦理入住|入住|退房)\s*/gi, ' ').trim() : ''
        items.push({ name: hotel || name, kind, day, ...(t.at !== undefined ? { at: t.at } : {}), ...(min ? { min } : {}), ...(c.cost ? { cost: c.cost } : {}) })
    }
    return { items, ...(startDate ? { startDate } : {}), days }
}
