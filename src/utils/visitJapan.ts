/**
 * Visit Japan Web 要填的資料（純函式）：從行程找出抵達日本的航班、第一晚住哪、住幾天，整理成它收的格式。
 * 官方網站沒有開放別的 App 帶入，所以是照它的欄位順序一格一格複製。
 * 欄位名稱和格式照數位廳 2022-09 的繁中操作說明書，再跟 2026 年 8 到 11 月的教學文對過；最新版說明書打不開，沒有逐格核對：
 * 地址、飯店只收半形大寫英文、數字、符號；郵遞區號、電話、航班號只收數字。
 */
import type { Day, Event, Transport } from '../stores/types'
import { daysBetween } from './booking'
import { dayIsoDate, tonightStay } from './today'

/** 住宿的英文資料，存在行程那一站（Event.entry） */
export type EntryStay = NonNullable<Event['entry']>
export const emptyEntry = (): EntryStay => ({ zip: '', addr: '', name: '', tel: '' })

const JP_AIRPORTS = new Set('HND NRT KIX ITM UKB NGO NKM FUK KKJ HSG KMJ OIT NGS KMI KOJ CTS OKD HKD AKJ OBO KUH MMB AOJ HNA AXT GAJ SDJ FKS IBR KIJ TOY KMQ NTQ FSZ MMJ OKJ HIJ IWK UBJ YGJ TTJ IZO TAK MYJ KCZ TKS OKA ISG SHI MMY'.split(' '))
/** 台灣旅客常搭的；沒列到的只寫代碼 */
const AIRLINES: Record<string, string> = {
    CI: '中華航空', BR: '長榮航空', JX: '星宇航空', IT: '台灣虎航', AE: '華信航空', B7: '立榮航空', NH: '全日空', JL: '日本航空', MM: '樂桃航空', GK: '捷星日本',
    ZG: 'ZIPAIR', TR: '酷航', CX: '國泰航空', UO: '香港快運', HX: '香港航空', KE: '大韓航空', OZ: '韓亞航空', '7C': '濟州航空', LJ: '真航空', TW: '德威航空',
    SQ: '新加坡航空', TG: '泰國航空', VN: '越南航空', VJ: '越捷航空', VZ: '泰國越捷', D7: '亞洲航空 X', MH: '馬來西亞航空', PR: '菲律賓航空', '5J': '宿霧太平洋',
}
/** 出發地要填城市的英文 */
const CITIES: Record<string, string> = { TPE: 'TAIPEI', TSA: 'TAIPEI', KHH: 'KAOHSIUNG', RMQ: 'TAICHUNG', TNN: 'TAINAN', HUN: 'HUALIEN', HKG: 'HONG KONG', MFM: 'MACAU', ICN: 'SEOUL', GMP: 'SEOUL', PUS: 'BUSAN', SIN: 'SINGAPORE', BKK: 'BANGKOK', DMK: 'BANGKOK' }

const code = (s?: string) => /\b[A-Z]{3}\b/.exec((s || '').toUpperCase())?.[0] || ''
const inJapan = (s?: string) => JP_AIRPORTS.has(code(s))
const FLIGHT = /(?:^|[^A-Z0-9])([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?-?(\d{2,4})(?!\d)/

interface Leg { day: number; t: Transport }
function legs(days: Day[]): Leg[] {
    return days.flatMap((d, day) => (d.events || []).flatMap(e => {
        const own = (e.transports || []).filter(t => t.type === 'flight')
        // 只在標題或備註寫了航班的，也認得
        const m = !own.length && e.category === 'flight' ? FLIGHT.exec(`${e.title} ${e.notes || ''}`.toUpperCase()) : null
        return (m ? [{ type: 'flight', flightNo: m[1] + m[2] } as Transport] : own).map(t => ({ day, t }))
    }))
}

export interface Arrival {
    /** 抵達日本那天 YYYY-MM-DD；沒設出發日期是空的 */
    date: string
    /** 航空公司代碼，例如 IT */
    airline: string
    airlineName: string
    /** 只有數字的航班號 */
    number: string
    /** 出發的城市（英文） */
    from: string
    /** 在日本幾天，頭尾都算 */
    nights: number
    /** 行程裡有沒有找到航班 */
    found: boolean
}

/** 飛進日本的第一班：在日本國內再轉機的，入境是在第一個機場辦 */
export function arrivalOf(days: Day[], startDate: string): Arrival {
    const all = legs(days)
    let i = all.findIndex(({ t }) => inJapan(t.arrAirport) && !inJapan(t.depAirport))
    // 沒寫機場代碼的，當作第一班就是去日本
    if (i < 0) i = all.findIndex(({ t }) => !code(t.arrAirport) && !inJapan(t.depAirport))
    const hit = i < 0 ? null : all[i], t = hit?.t
    const no = /^([A-Z0-9]{2})\s?-?0*(\d{1,4})$/.exec((t?.flightNo || '').trim().toUpperCase())
    const back = i < 0 ? undefined : all.slice(i + 1).find(x => inJapan(x.t.depAirport) && !!code(x.t.arrAirport) && !inJapan(x.t.arrAirport))
    // 半夜才到的，抵達是隔天
    const late = !!t?.dep && !!t.arr && t.arr < t.dep ? 1 : 0
    const date = startDate ? dayIsoDate(startDate, (hit?.day || 0) + late) : ''
    const end = startDate ? dayIsoDate(startDate, back ? back.day : Math.max(0, days.length - 1)) : ''
    return {
        date, airline: no?.[1] || '', airlineName: AIRLINES[no?.[1] || ''] || '', number: no?.[2] || '',
        from: CITIES[code(t?.depAirport)] || '', nights: date ? Math.max(1, daysBetween(date, end) + 1) : 0, found: !!no,
    }
}

/** 第一晚住的那一站 */
export function firstStay(days: Day[], date: string): { day: number; event: Event } | null {
    const tonight = date ? tonightStay(days, date) : null
    for (const [day, d] of days.entries()) {
        const event = (d.events || []).find(e => tonight ? e === tonight : e.category === 'stay' && !/退房|check.?out/i.test(e.title))
        if (event) return { day, event }
    }
    return null
}

/** 半形大寫，拿掉長音和重音符號：「Kabukichō」→「KABUKICHO」 */
export const latin = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[‐‑–—−ー]/g, '-').replace(/[’‘]/g, "'").replace(/[、，]/g, ',').replace(/\s+/g, ' ').trim().toUpperCase()
/** 都是它收的字 */
export const isLatin = (s: string) => /^[\x20-\x7E]+$/.test(s)
export const digits = (s: string) => s.normalize('NFKC').replace(/\D/g, '')
/** 日本國內的打法：+81 92-123-4567 → 0921234567 */
export function telForm(s: string): string {
    const n = s.normalize('NFKC').trim(), d = digits(n)
    // 沒打「+」的 81963120655 也是國碼：日本國內的號碼都是 0 開頭
    if (!/^(\+|0081)/.test(n) && !/^81\d{9,11}$/.test(d)) return d
    return d.replace(/^(00)?81/, '').replace(/^0?/, '0')
}
const ZIP = /(^|[^\d-])〒?\s*(\d{3})-(\d{4})(?![\d-])/
/** 整段地址貼進來時，把郵遞區號拿出來 */
export function splitZip(addr: string): { zip: string; addr: string } {
    const n = addr.normalize('NFKC'), m = ZIP.exec(n)
    return m ? { zip: m[2] + m[3], addr: n.replace(ZIP, '$1').replace(/[,\s]+$/, '').replace(/^[,\s]+/, '').replace(/,\s*,/g, ',') } : { zip: '', addr }
}

/** 前面的欄位已經選過的都道府縣和大城市 */
const BIG = new Set('HOKKAIDO AOMORI IWATE MIYAGI AKITA YAMAGATA FUKUSHIMA IBARAKI TOCHIGI GUNMA SAITAMA CHIBA TOKYO KANAGAWA NIIGATA TOYAMA ISHIKAWA FUKUI YAMANASHI NAGANO GIFU SHIZUOKA AICHI MIE SHIGA KYOTO OSAKA HYOGO NARA WAKAYAMA TOTTORI SHIMANE OKAYAMA HIROSHIMA YAMAGUCHI TOKUSHIMA KAGAWA EHIME KOCHI FUKUOKA SAGA NAGASAKI KUMAMOTO OITA MIYAZAKI KAGOSHIMA OKINAWA SAPPORO SENDAI YOKOHAMA KAWASAKI NAGOYA KOBE KITAKYUSHU NAHA KANAZAWA'.split(' '))
/**
 * 從 Google 地圖、訂房信貼來的整段地址，只留町名和門牌：
 * 「日本 Kumamoto, Chuo Ward, Shimotori, 1 Chome−9−1」→「SHIMOTORI 1-9-1」。拆不出町名就只清掉國名
 */
export function tidyAddr(raw: string): { zip: string; addr: string } {
    const { zip, addr } = splitZip(raw)
    const all = latin(addr.replace(/^\s*(日本国?|JAPAN)[\s,、]*/i, '').replace(/[\s,、]*(日本|JAPAN)\s*$/i, '')).replace(/(\d+)\s*-?\s*CHOME\b[\s,-]*(?=\d)/g, '$1-').replace(/(\d+)\s*-?\s*CHOME\b/g, '$1')
    const parts = all.split(',').map(x => x.trim()).filter(Boolean)
    const keep = parts.filter(x => !BIG.has(x) && !/([ -](KU|WARD|SHI|CITY|KEN|PREFECTURE|PREF\.?)|^(OSAKA|KYOTO)-FU|^TOKYO-TO)$/.test(x))
    return { zip, addr: keep.some(x => /[A-Z]{2}/.test(x)) ? keep.join(' ') : parts.join(', ') }
}

/** 整理成要存的樣子 */
export const cleanEntry = (e: EntryStay): EntryStay => ({ zip: digits(e.zip).slice(0, 7), addr: tidyAddr(e.addr).addr.slice(0, 120), name: latin(e.name).slice(0, 80), tel: telForm(e.tel).slice(0, 15) })

/** 第一段它不收的字 */
const odd = (s: string) => /[^\x20-\x7E]+/.exec(s)?.[0].slice(0, 12) || ''
/** 哪裡還不能用；空的就是可以 */
export function entryIssue(raw: EntryStay): string {
    const e = cleanEntry(raw)
    if (!/^\d{7}$/.test(e.zip)) return '郵遞區號要 7 個數字'
    if (!e.addr) return '還沒填地址'
    if (!isLatin(e.addr)) return `地址裡的「${odd(e.addr)}」要改成英文，符號可以用`
    if (e.addr.endsWith('-') || !/\d/.test(e.addr)) return '地址最後的門牌還沒補'
    if (!e.name) return '還沒填飯店名稱'
    if (!isLatin(e.name)) return `飯店名稱裡的「${odd(e.name)}」要改成英文，符號可以用`
    if (!/^0\d{9,10}$/.test(e.tel)) return '電話要是日本的號碼，例如 0921234567'
    return ''
}
