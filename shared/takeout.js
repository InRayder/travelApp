/**
 * 「帶出去」：能交給外面服務的行程欄位，以及轉成行事曆檔（.ics，RFC 5545）。
 * 前端（下載檔案、LINE 文字、地圖路線）與伺服器（api/_lib/calendarHandler.js）共用。
 * 純 JS，型別寫在 takeout.d.ts。
 */
import { addDays, destinationTimeZone, HOME_ZONE, hmToMinutes, zonedToUtc } from './reminders.js'

/**
 * 對外資料清單：只有寫在這裡的欄位可以離開 App，要給新的外部服務也一律經過 outEvent。
 * 沒列的都不給：確認碼、訂房代號、花費、收款帳號、信用卡、日記、票券照片、旅伴帳號。
 * 備註可能寫了代號或電話，要使用者自己打開才給。
 */
const EVENT_FIELDS = ['id', 'title', 'location', 'lat', 'lng', 'category', 'time', 'endTime', 'duration']
const TRANSPORT_FIELDS = ['type', 'company', 'line', 'direction', 'flightNo', 'depAirport', 'arrAirport', 'dep', 'arr', 'duration']

const pick = (o, keys) => Object.fromEntries(keys.filter(k => o?.[k] !== undefined && o[k] !== null && o[k] !== '').map(k => [k, o[k]]))

/** 一站能給外面的部分 */
export function outEvent(e, { notes = false } = {}) {
    const out = pick(e, EVENT_FIELDS)
    const legs = (Array.isArray(e?.transports) ? e.transports : []).filter(Boolean).map(t => pick(t, TRANSPORT_FIELDS))
    if (legs.length) out.transports = legs
    if (notes && e?.notes) out.notes = String(e.notes)
    return out
}

const TYPE_NAMES = { walk: '走路', public: '搭車', express: '特急／新幹線', ferry: '搭船', taxi: '計程車', drive: '開車', flight: '飛機' }

/** 一段交通：「地鐵 機場線 14:30→14:36」 */
export function legText(t) {
    const name = t.type === 'flight'
        ? ['飛機', t.flightNo, t.depAirport && t.arrAirport && `${t.depAirport}→${t.arrAirport}`]
        : [[t.company, t.line].filter(Boolean).join(' ') || TYPE_NAMES[t.type] || '交通', t.direction && `往${t.direction}`]
    const time = t.dep && t.arr ? `${t.dep}→${t.arr}` : t.dep ? `${t.dep} 出發` : t.duration ? `約 ${t.duration} 分鐘` : ''
    return [...name, time].filter(Boolean).join(' ')
}

const esc = (s) => String(s ?? '')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')

const bytes = (c) => {
    const n = c.codePointAt(0)
    return n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4
}

/** 一行最多 75 bytes，超過要換行再縮一格；中文不能從字中間切 */
function fold(line) {
    let out = '', used = 0
    for (const c of line) {
        const b = bytes(c)
        if (used + b > 75) {
            out += '\r\n '
            used = 1
        }
        out += c
        used += b
    }
    return out
}

const stamp = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '')
const DAY = 1440

const TW_AIRPORTS = ['TPE', 'TSA', 'KHH', 'RMQ', 'TNN']

/** 機場在哪個時區：台灣的機場用台灣時間，其他當作在目的地 */
export const airportZone = (code, tz) => TW_AIRPORTS.includes(String(code || '').trim().toUpperCase()) ? HOME_ZONE : tz

/** 航班的起飛、抵達各用當地時間；其他都用目的地時區 */
function zonesOf(e, tz) {
    const f = (e.transports || []).find(t => t.type === 'flight')
    return f ? [airportZone(f.depAirport, tz), airportZone(f.arrAirport, tz)] : [tz, tz]
}

/** 這一站的開始、結束（UTC 毫秒）；沒填時間回傳 null */
export function spanOf(e, iso, tz) {
    const from = hmToMinutes(e.time)
    if (from === null) return null
    const [startZone, endZone] = zonesOf(e, tz)
    const start = zonedToUtc(iso, from, startZone)
    const until = hmToMinutes(e.endTime)
    if (until !== null) {
        const end = zonedToUtc(iso, until, endZone)
        if (end > start) return { start, end }
        // 過午夜（23:00–01:00）算到隔天；差太多的是填錯，照預設長度
        const next = zonedToUtc(iso, until + DAY, endZone)
        if (next - start <= 12 * 3600_000) return { start, end: next }
    }
    const minutes = Number(e.duration) > 0 ? Math.min(Number(e.duration), DAY) : e.category === 'stay' ? 30 : 60
    return { start, end: start + minutes * 60_000 }
}

/** 雲端舊資料可能沒有 id：用站名算一個固定的，換時間、換天都還是同一筆 */
function fallbackId(e) {
    let h = 0
    for (const c of `${e.title}|${e.location}`) h = (h * 31 + c.codePointAt(0)) >>> 0
    return `t${h.toString(36)}`
}

/**
 * 整趟行程轉成行事曆檔。UID 跟著每一站的 id，所以改時間、換順序時行事曆是更新同一筆，不會多一筆。
 * @param trip { title, startDate, destinationId, days }
 */
export function tripToIcs(trip, { tripId = 'local', notes = false, now = Date.now(), homeZone = HOME_ZONE } = {}) {
    const tz = destinationTimeZone(trip.destinationId, homeZone)
    const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Easy Trip//ZH-TW', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        `X-WR-CALNAME:${esc(trip.title || 'Easy Trip')}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ]
    const seen = new Map()
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(trip.startDate || '') && !Number.isNaN(Date.parse(trip.startDate))
    ;(valid ? trip.days : []).forEach((day, i) => {
        const iso = addDays(trip.startDate, i)
        for (const raw of day.events || []) {
            if (!raw || typeof raw !== 'object') continue
            const e = outEvent(raw, { notes })
            const id = String(e.id || fallbackId(e)).replace(/[^\w-]/g, '')
            const n = (seen.get(id) || 0) + 1
            seen.set(id, n)
            const span = spanOf(e, iso, tz)
            lines.push('BEGIN:VEVENT', `UID:${id}${n > 1 ? `-${n}` : ''}@${tripId}.easytrip`, `DTSTAMP:${stamp(now)}`)
            if (span) lines.push(`DTSTART:${stamp(span.start)}`, `DTEND:${stamp(span.end)}`)
            else lines.push(`DTSTART;VALUE=DATE:${iso.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(iso, 1).replace(/-/g, '')}`)
            lines.push(`SUMMARY:${esc(e.title || '未命名')}`)
            if (e.location) lines.push(`LOCATION:${esc(e.location)}`)
            if (Number.isFinite(e.lat) && Number.isFinite(e.lng)) lines.push(`GEO:${e.lat};${e.lng}`)
            const desc = [...(e.transports || []).map(legText), e.notes].filter(Boolean).join('\n')
            if (desc) lines.push(`DESCRIPTION:${esc(desc)}`)
            lines.push('END:VEVENT')
        }
    })
    lines.push('END:VCALENDAR')
    return lines.map(fold).join('\r\n') + '\r\n'
}
