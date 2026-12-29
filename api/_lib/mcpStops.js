/** 連接器提的一站：欄位怎麼寫、換成 App 存的格式。改行程（mcpTools.js）和開新行程（mcpNewTrip.js）共用 */
import { z } from 'zod'
import { flightKey, flightStop } from '../../shared/flightStop.js'
import { addDays, hmToMinutes, minutesToHm } from '../../shared/reminders.js'
import { validStart } from './lineCore.js'
import { clean, round6, source, ToolError } from './mcpTrip.js'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe('當地時間，24 小時制 HH:MM')
export const date = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/).describe('YYYY-MM-DD')
/** 跟 src/data/placeKinds.ts 一樣，connector.test.js 會對 */
export const KINDS = {
    shrine: '神社', temple: '寺廟', church: '教堂', castle: '城堡', heritage: '世界遺產', oldtown: '老街', museum: '博物館', art: '美術館', aquarium: '水族館', zoo: '動物園',
    park: '遊樂園', market: '市場', view: '展望台', garden: '庭園', nature: '國家公園', onsen: '溫泉', beach: '海灘', port: '港口', light: '燈塔', station: '車站',
}
const booking = z.strictObject({
    status: z.enum(['booked', 'todo']).describe('booked 已經訂好、todo 還沒訂'),
    code: z.string().trim().min(1).max(60).optional().describe('確認碼、訂位代號'),
    free_cancel_until: date.optional().describe('這天（含）以前可以免費取消'),
    deadline: date.optional().describe('還沒訂的，要在這天前訂好'),
}).describe('預訂狀態。只填使用者給的訂單上有寫的，不要猜，也不要放護照、信用卡號碼。App 裡原本的你看不到，沒給的欄位會留著')
const fields = {
    title: z.string().trim().min(1).max(80).optional(),
    time: time.optional(),
    end_time: time.optional().describe('只改 time 時可以不給，會照原本停留的長度一起移'),
    location: z.string().trim().max(160).optional().describe('地址，或在地圖上找得到的地點名稱'),
    lat: z.number().min(-90).max(90).optional()
        .describe('地圖圖釘的緯度（WGS84），跟 lng 一起給。有給，App 的地圖才會出現這一站，所以座標放這裡，不要寫進 notes。只填在地圖上查到的，不要憑印象。改 location 時一起給，不然原本的圖釘會拿掉'),
    lng: z.number().min(-180).max(180).optional().describe('地圖圖釘的經度'),
    // 剛上線時叫 pin。聊天 App 會留著舊的工具說明一陣子，所以還是收
    pin: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional().describe('舊寫法，請改用 lat、lng'),
    category: z.enum(['fun', 'food', 'shop', 'stay']).optional().describe('fun 景點、food 吃、shop 逛街、stay 住宿'),
    notes: z.string().trim().max(500).optional(),
    transports: z.array(z.object({
        type: z.enum(['walk', 'public', 'express', 'ferry', 'taxi', 'drive']).describe('public 地鐵公車、express 特急或新幹線'),
        company: z.string().trim().max(60).optional(),
        line: z.string().trim().max(60).optional(),
        direction: z.string().trim().max(60).optional().describe('往哪個方向'),
        dep: time.optional(),
        arr: time.optional(),
        duration: z.number().int().min(1).max(1440).optional().describe('分鐘'),
    })).max(6).optional().describe('怎麼「到」這一站。給了就整個換掉原本的，空陣列是清掉'),
    kind: z.enum([...Object.keys(KINDS), 'none']).optional()
        .describe(`這站本身是哪種地點，圖鑑和貼紙會用到。App 會照名稱自動判斷，判斷錯或看不出來才需要給：${Object.entries(KINDS).map(([id, name]) => `${id} ${name}`).join('、')}、none 都不是。get_trip 已經有 kind 的是選過的，使用者沒說就不要改`),
    booking: booking.optional(),
    stay: z.strictObject({ check_in: date, check_out: date, check_in_time: time.optional(), check_out_time: time.optional() }).optional()
        .describe('住宿的入住日、退房日，category 是 stay 才能給。住好幾晚只加一站，放在入住那天'),
    discounts: z.array(z.strictObject({
        name: z.string().trim().min(1).max(80),
        source: source.describe('寫著這個優惠的網頁，最好是官網。要真的打開看過的，不要編造'),
        terms: z.string().trim().max(200).optional().describe('怎麼用、限制'),
        code: z.string().trim().max(40).optional().describe('優惠代碼'),
        until: date.optional().describe('到哪一天'),
    })).min(1).max(5).optional().describe('加上這一站能用的優惠，原本的會留著，同名的會換掉。去的那天已經過期的不要給'),
}
export const dayNo = z.number().int().min(1).max(60)
const airport = z.string().regex(/^[A-Z]{3}$/).describe('機場代號，例如 TPE')
export const newStopFields = { ...fields, title: z.string().trim().min(1).max(80), time }
export const flightFields = {
    flight_no: z.string().trim().regex(/^[A-Za-z0-9]{2} ?\d{1,4}$/).describe('例如 BR106'),
    from: airport, to: airport, dep: time.describe('起飛，當地時間 HH:MM'), arr: time.optional().describe('抵達，當地時間 HH:MM'), booking: booking.optional(),
}
export const trainFields = {
    time: time.describe('這天回住宿最後一班的發車時間，過午夜寫 00:12'),
    line: z.string().trim().max(40).optional(), from: z.string().trim().max(40).optional().describe('上車的站'), note: z.string().trim().max(120).optional(),
    source: source.describe('查到這個時間的時刻表網頁。要真的打開看過的，不要編造；查不到就不要提'),
}
// strict：看不懂的欄位要退回去說，默默丟掉的話 AI 會以為有改到
export const change = z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('add'), day: dayNo, ...newStopFields }),
    z.strictObject({
        type: z.literal('update'), stop_id: z.string().max(100), move_to_day: dayNo.optional().describe('要換到別天才給'), ...fields,
        add_note: z.string().trim().min(1).max(300).optional().describe('在原本的備註後面加一段（參觀重點、提醒），原本寫的會留著。看不到備註的時候也能用；跟 notes 二選一'),
    }),
    z.strictObject({ type: z.literal('remove'), stop_id: z.string().max(100) }),
    z.strictObject({
        type: z.literal('add_flight'), day: dayNo.describe('起飛那天是第幾天'), ...flightFields,
    }),
    z.strictObject({
        type: z.literal('last_train'), day: dayNo, ...trainFields,
    }),
])

export const bookingOf = (b) => b && clean({ status: b.status, code: b.code, freeCancelUntil: b.free_cancel_until, deadline: b.deadline })

/** 要存的欄位名稱跟行程的一致。booking、stayInfo、discounts 在 App 套用時和原本的合在一起 */
export function setOf({ add_note, title, time, end_time, location, lat, lng, pin = { lat, lng }, category, notes, transports, kind, booking, stay, discounts }, today) {
    if ((pin.lat === undefined) !== (pin.lng === undefined)) throw new ToolError('lat 和 lng 要一起給。')
    if (stay && stay.check_out <= stay.check_in) throw new ToolError('退房日要在入住日之後。')
    return clean({ title, time, endTime: end_time, location, lat: round6(pin.lat), lng: round6(pin.lng), category, notes, addNote: add_note, transports: transports?.map(clean), kind,
        booking: bookingOf(booking),
        stayInfo: stay && clean({ startDate: stay.check_in, endDate: stay.check_out, checkIn: stay.check_in_time, checkOut: stay.check_out_time }),
        discounts: discounts?.map(d => clean({ name: d.name, url: d.source, terms: d.terms, code: d.code, until: d.until, checkedAt: today })),
    })
}

/** 只改開始時間：結束時間照原本停留的長度一起移，不會變成比開始還早 */
export function shiftEnd(e, set) {
    const from = hmToMinutes(e.time), end = hmToMinutes(e.endTime)
    if (!set.time || set.endTime || from === null || end === null) return set
    return { ...set, endTime: minutesToHm((hmToMinutes(set.time) + (end - from + 1440) % 1440) % 1440) }
}

export function needStay(c, category) {
    if (c.stay && category !== 'stay') throw new ToolError('只有 category 是 stay 的站才能給 stay。')
}

/** 下面三個的 at：{ day 從 0 開始, start 出發日, count 幾天, today } */
export function stopChange(c, { day, start, today }) {
    needStay(c, c.category)
    const on = validStart(start) && addDays(start, day)
    if (c.stay && on && c.stay.check_in !== on) throw new ToolError(`第 ${day + 1} 天是 ${on}，住宿要放在入住那天。`)
    return { type: 'add', day, id: '', set: setOf(c, today) }
}
export function flightChange(c, { day, count }) {
    const set = flightStop({ flightNo: flightKey(c.flight_no), from: c.from, to: c.to, time: c.dep, endTime: c.arr || '' }, day, count)
    return { type: 'add', day, id: '', set: clean({ ...set, booking: bookingOf(c.booking) }) }
}
/** id、before 是給還沒更新的舊版 App 看的：它會當成「不在行程裡」而略過，不會壞掉 */
export const trainChange = (c, { day }) =>
    ({ type: 'lastTrain', day, id: '', before: { title: '末班車', time: '' }, set: clean({ time: c.time, line: c.line, from: c.from, note: c.note, source: c.source }) })
