/**
 * LINE 阿琵的「天氣」「回飯店」「附近」：讀行程、查天氣和警報、排成卡片。不寫任何東西，傳來的位置算完就丟。
 */
import { addDays, hmToMinutes, lastDeparture, minutesToHm, zonedParts, zonedToUtc } from '../../shared/reminders.js'
import { areaAlerts, findAreas, JMA, jmaPage } from '../../shared/jma.js'
import { drawLot, lotPool } from '../../shared/lots.js'
import { distanceKm } from '../../shared/places.js'
import { spanOf } from '../../shared/takeout.js'
import { taxiLang, taxiLine } from '../../shared/taxi.js'
import { fetchWeather } from './pushCore.js'
import { appUrl, button, card, dayTitle, eventsOf, GOLD, nextStop, QUICK, say, sayButton, SOFT, stayOn, stopMap, text, tripClock } from './lineCore.js'

const titleOf = (trip) => String(trip.title || '我的行程').slice(0, 60)
const hasPoint = (e) => Number.isFinite(e?.lat) && Number.isFinite(e.lng) && !!(e.lat || e.lng)
const clip = (s, n) => { const v = String(s || '').trim(); return v.length > n ? `${v.slice(0, n - 1)}…` : v }

// ---------- 天氣和警報 ----------

/** Open-Meteo 看得到幾天內 */
const FORECAST_DAYS = 15
const MAX_PLACES = 4
/** 這麼近的站天氣一樣，只列一個 */
const SAME_WEATHER_KM = 6
const RED = '#A32A17'

const sky = (c) => c === 0 ? '晴' : c <= 2 ? '晴時多雲' : c === 3 ? '陰' : c <= 48 ? '有霧' : c >= 95 ? '雷雨' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? '下雪' : c >= 80 ? '陣雨' : '下雨'

async function jmaJson(path) {
    const res = await fetch(`${JMA}/${path}`, { signal: AbortSignal.timeout(6000) })
    if (!res.ok) throw new Error(`jma ${res.status}`)
    return res.json()
}
/** 對照表不太會變，這個函式還醒著時只抓一次；失敗的不留 */
const once = new Map()
const jmaOnce = (path) => {
    if (!once.has(path)) once.set(path, jmaJson(path).catch(e => { once.delete(path); throw e }))
    return once.get(path)
}

/** 這幾站所在的市町村現在有什麼警報；不在日本回 null */
async function alertRows(stops, now) {
    let failed = false
    const at = await Promise.all(stops.map(e => findAreas(e, jmaOnce).catch(() => { failed = true; return [] })))
    const areas = [...new Map(at.flat().map(a => [a.code, a])).values()]
    if (!areas.length && !failed) return null
    const found = await areaAlerts(areas, jmaJson, now)
    const rows = [], minor = new Map()
    let office = areas[0]?.office || ''
    for (const a of [...found.areas].sort((x, y) => (y.alerts[0]?.level || 0) - (x.alerts[0]?.level || 0))) {
        const big = a.alerts.filter(x => x.level !== 2)
        for (const x of a.alerts) if (x.level === 2) minor.set(x.name, [...(minor.get(x.name) || []), a.name])
        if (!big.length) continue
        if (!rows.length) office = a.office
        rows.push(text(`${a.name}：${big.map(x => x.name ? `${x.name}${x.seaOnly ? '（海上）' : ''}` : '有新公告').join('、')}`, { weight: 'bold', color: RED }))
        rows.push(text(`會影響：${stops.filter((_, i) => at[i].some(y => y.code === a.code)).map(e => clip(e.title, 20)).join('、')}`, { size: 'xs' }))
    }
    const big = [...rows]
    if (minor.size) rows.push(text([...minor].map(([name, where]) => `${name}（${where.join('、')}）`).join('、'), { size: 'xs', color: SOFT }))
    if (failed || found.failed) rows.push(text('有地方查不到警報，不代表沒有，請看氣象廳原文。', { size: 'xs', color: RED }))
    else if (!rows.length) rows.push(text('日本氣象廳現在沒有對這幾站發警報。', { size: 'xs', color: SOFT }))
    return { rows: rows.slice(0, 12), big: big.slice(0, 6), office }
}

/** 早報用：那天第一個有位置的站（都沒有就看住宿）一句話的天氣；查不到是空的 */
export async function dayWeather(trip, i, date) {
    const spot = eventsOf(trip.days[i]).find(e => e.category !== 'flight' && hasPoint(e)) || stayOn(trip, i)?.e
    const w = hasPoint(spot) ? await fetchWeather(spot.lat, spot.lng, date) : null
    return w ? `${clip(spot.title, 20)}：${sky(w.code)}，${Math.round(w.min)}°–${Math.round(w.max)}°${w.rain != null ? `，降雨 ${w.rain}%` : ''}` : ''
}
/** 早報用：只有警報以上才講，注意報和「沒有警報」不放 */
export async function bigAlerts(trip, i, now) {
    const stops = eventsOf(trip.days[i]).filter(e => e.category !== 'flight' && hasPoint(e)).slice(0, 12)
    return stops.length ? (await alertRows(stops, now))?.big || [] : []
}

/** 「天氣」「明天天氣」「後天天氣」 */
export async function weatherReply(trip, { now, origin, said, homeZone }) {
    const { tz, today, index, phase } = tripClock(trip, now, homeZone)
    if (phase === 'after') return say(`「${titleOf(trip)}」已經結束了。`, true)
    const more = /後天/.test(said) ? 2 : /明/.test(said) ? 1 : 0
    const i = Math.max(0, index + more)
    if (i >= trip.days.length) return say('那天已經不在這趟行程裡了。', true)
    const date = addDays(trip.startDate, i), far = Math.round((Date.parse(date) - Date.parse(today)) / 86400_000)
    if (far > FORECAST_DAYS) return say(`還有 ${-index} 天才出發，預報只看得到 ${FORECAST_DAYS} 天內。快出發時再問我。`, true)

    // 今天的只看還沒結束的；都走完了或都沒有位置，就看晚上住的地方
    const all = eventsOf(trip.days[i]), stay = stayOn(trip, i)?.e
    const left = all.filter(e => e.category !== 'flight' && (far > 0 || (spanOf(e, date, tz)?.end ?? Infinity) > now))
    const stops = [...left.filter(hasPoint), ...(hasPoint(stay) && !left.includes(stay) ? [stay] : [])].slice(0, 12)
    if (!stops.length) return say(`Day ${i + 1} 的站都還沒有地圖位置，查不到天氣。到 App 點開那一站，選好地點就可以。`, true)

    const places = []
    for (const e of stops) if (places.length < MAX_PLACES && !places.some(p => distanceKm(p, e) < SAME_WEATHER_KM)) places.push(e)
    const [weather, alerts] = await Promise.all([
        Promise.all(places.map(e => fetchWeather(e.lat, e.lng, date))),
        // 警報是「現在」的狀況，太遠的日子查了沒有意義
        far <= 1 ? alertRows(stops, now).catch(() => ({ rows: [text('現在查不到警報，不代表沒有。', { size: 'xs', color: RED })], office: '' })) : null,
    ])
    const body = weather.flatMap((w, k) => w ? [text(clip(places[k].title, 24), { weight: 'bold' }), text(`${sky(w.code)}　${Math.round(w.min)}°–${Math.round(w.max)}°${w.rain != null ? `　降雨 ${w.rain}%` : ''}`, { color: w.rain >= 50 ? RED : SOFT })] : [])
    if (weather.some(w => !w)) body.push(text(body.length ? '有些地方現在查不到天氣。' : '現在查不到天氣，等一下再問一次。', { size: 'xs', color: SOFT }))
    if (alerts) body.push({ type: 'separator' }, ...alerts.rows)
    body.push(text('天氣資料：Open-Meteo', { size: 'xxs', color: SOFT }))
    const title = dayTitle(trip, i)
    return card({
        alt: `${title} 的天氣`, kicker: `${titleOf(trip)}・天氣${phase === 'before' ? `，還有 ${-index} 天出發` : ''}`, title, body,
        footer: [...(alerts ? [button('看氣象廳原文', jmaPage(alerts.office))] : []), button('打開 Easy Trip', appUrl(origin, '/today'))],
    })
}

// ---------- 回飯店 ----------

/** 凌晨 4 點前還算前一晚 */
const LATE_HOUR = 4

/** 這一晚的末班車：App 存的優先，沒有就看回住宿那段交通的班次 */
function lastTrain(trip, night, stay) {
    const saved = trip.days[night]?.lastTrain, at = hmToMinutes(saved?.time)
    if (at !== null) return { min: at < LATE_HOUR * 60 ? at + 1440 : at, how: [saved.line, saved.from ? `${saved.from}上車` : ''].filter(Boolean).join('・') }
    const seg = eventsOf(trip.days[night]).includes(stay) && stay.transports?.find(t => lastDeparture(t) !== null)
    return seg ? { min: lastDeparture(seg), how: seg.line || seg.company || '' } : null
}

function tonight(trip, now, homeZone) {
    const clock = tripClock(trip, now, homeZone), { hour } = zonedParts(now, clock.tz)
    const night = Math.max(0, clock.index - (hour < LATE_HOUR && clock.index > 0 ? 1 : 0))
    return { ...clock, night, stay: stayOn(trip, night)?.e }
}
const NO_STAY = '這一晚還沒填住宿。到 App 的行程加一站「住宿」，我就知道了。'

/** 「回飯店」：末班車、地址、給司機看 */
export function backReply(trip, { now, origin, homeZone, name = '' }) {
    const { tz, phase, night, stay } = tonight(trip, now, homeZone)
    if (phase === 'after') return say(`「${titleOf(trip)}」已經結束了。`, true)
    if (!stay) return say(phase === 'during' && night === trip.days.length - 1 ? '今天是最後一天，沒有排住宿。' : NO_STAY, true)
    const body = []
    if (stay.location && stay.location !== stay.title) body.push(text(stay.location, { color: SOFT }))
    if (phase === 'during') {
        const t = lastTrain(trip, night, stay)
        if (!t) body.push(text('末班車還沒查。到 App 的「今天」頁，點「末班車」查好存起來，我就會說。', { size: 'xs', color: SOFT }))
        else {
            const left = Math.floor((zonedToUtc(addDays(trip.startDate, night), t.min, tz) - now) / 60_000)
            body.push(text(`末班車 ${minutesToHm(t.min)}`, { weight: 'bold', size: 'lg', color: left < 0 ? RED : GOLD }))
            if (t.how) body.push(text(clip(t.how, 60)))
            body.push(text(left < 0 ? '已經開走了，可以改搭計程車。' : `還有 ${left >= 60 ? `${Math.floor(left / 60)} 小時 ` : ''}${left % 60} 分鐘。這是先前存的時間，請再看一次站內時刻表。`, { size: 'xs', color: SOFT }))
        }
    } else body.push(text('這是第一晚住的地方。', { size: 'xs', color: SOFT }))
    return card({
        alt: `回飯店：${clip(stay.title, 60)}`, kicker: `${titleOf(trip)}・回飯店`, title: clip(stay.title, 60), body,
        footer: [sayButton('給司機看', `${name}給司機看`, 'primary'), button('開地圖', stopMap(stay)), button('打開 Easy Trip', appUrl(origin, '/today'))],
    })
}

/** 「給司機看」：當地文字放大 */
export function taxiReply(trip, { now, origin, homeZone }) {
    const { phase, stay } = tonight(trip, now, homeZone)
    if (phase === 'after') return say(`「${titleOf(trip)}」已經結束了。`, true)
    if (!stay) return say(NO_STAY, true)
    const { name, addr } = stay.local || {}
    const open = button('打開計程車卡', appUrl(origin, '/conversation'))
    if (!addr) return card({
        alt: '還沒有當地文字的地址', kicker: `${titleOf(trip)}・給司機看`, title: clip(stay.title, 60),
        body: [text('還沒有當地文字的地址。到 App 的「會話 → 計程車卡」點這間住宿，按「幫我找」或自己貼上，存好我就能放大給司機看。'), text('急的話先開地圖給司機看。', { size: 'xs', color: SOFT })],
        footer: [button('開地圖', stopMap(stay), 'primary'), open],
    })
    const line = taxiLine(taxiLang(trip.destinationId))
    return card({
        alt: `${line} ${clip(name || stay.title, 60)}`, kicker: '給司機看：請載我到這裡', title: line,
        body: [text(name || stay.title, { size: 'xxl', weight: 'bold' }), text(addr, { size: 'xl', weight: 'bold' })],
        footer: [button('開地圖', stopMap(stay), 'primary'), open],
    })
}

// ---------- 附近 ----------

const NEAR_KM = 3, MAX_NEAR = 5
const KIND_NAME = { meal: '吃的', cafe: '咖啡甜點', spot: '景點' }
const kmText = (km) => km < 0.95 ? `約 ${Math.max(50, Math.round(km * 20) * 50)} 公尺` : `約 ${km < 10 ? km.toFixed(1) : Math.round(km)} 公里`

export const ASK_PLACE = { ...say('按下面的「傳我的位置」，我看離你最近、還沒排的是哪幾個。位置算完就丟，不會存。'), quickReply: { items: [{ type: 'action', action: { type: 'location', label: '傳我的位置' } }, ...QUICK.items] } }
export const NEAR_IN_GROUP = '附近的要一對一問我，才不會把你的位置傳給大家看。加我好友、連接 LINE 之後說「附近」。'

/** 「抽一個」帶的位置只留到約 100 公尺 */
export const readNear = (data) => {
    const m = /^near:(-?\d{1,2}\.\d{3}),(-?\d{1,3}\.\d{3})$/.exec(String(data || ''))
    return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null
}

async function lotsAround(db, trip, here) {
    const guides = (await db.collection(`trips/${trip.id}/guides`).get()).docs.map(d => d.data())
    const lots = lotPool({ guides: guides.map(g => ({ key: g._key || '', guide: g })), backups: trip.main.backups, days: trip.days })
    const placed = lots.filter(hasPoint).map(l => ({ ...l, km: distanceKm(here, l) })).sort((a, b) => a.km - b.km)
    return { total: lots.length, placed, near: placed.filter(l => l.km <= NEAR_KM) }
}
const lotMap = (l) => stopMap({ location: [l.title, l.place !== l.title ? l.place : ''].filter(Boolean).join(' ') })

/** 離這裡最近、還沒排的 */
export async function nearReply(db, trip, here, { now, origin, homeZone }) {
    const { total, placed, near } = await lotsAround(db, trip, here)
    if (!placed.length) return say(total ? '還沒排的都沒有地圖位置，算不出遠近。到 App 的攻略補上地點就可以。' : '沒有還沒排的地方了。先在 App 的「攻略」收幾個想去的。', true)
    const show = (near.length ? near : placed).slice(0, MAX_NEAR), { tz } = tripClock(trip, now, homeZone)
    const next = nextStop(trip, tz, now)?.e
    const rows = show.map(l => ({
        type: 'box', layout: 'horizontal', spacing: 'md', action: { type: 'uri', label: '開地圖', uri: lotMap(l) },
        contents: [
            { type: 'box', layout: 'vertical', contents: [text(l.title, { weight: 'bold' }), text(`${KIND_NAME[l.kind]}　${kmText(l.km)}`, { size: 'xs', color: SOFT })] },
            text('地圖', { flex: 0, size: 'xs', color: '#2F5C96' }),
        ],
    }))
    const data = `near:${here.lat.toFixed(3)},${here.lng.toFixed(3)}`
    return card({
        alt: `附近想去的：${show.map(l => l.title).join('、')}`, kicker: `${titleOf(trip)}・附近想去的`, title: near.length ? `離你最近的 ${show.length} 個` : `${NEAR_KM} 公里內沒有，最近的是`,
        body: [...rows, text(`距離是直線算的，走路會再遠一點。${hasPoint(next) ? `離下一站「${clip(next.title, 20)}」${kmText(distanceKm(here, next))}。` : ''}`, { size: 'xs', color: SOFT })],
        footer: [...(near.length > 1 ? [{ ...button('抽一個', '', 'primary'), action: { type: 'postback', label: '抽一個', data, displayText: '抽一個' } }] : []), button('打開 Easy Trip', appUrl(origin, '/today'))],
    })
}

/** 從附近的抽一個 */
export async function nearLot(db, trip, here, { origin, random }) {
    const { near } = await lotsAround(db, trip, here), got = drawLot(near, [], random)
    if (!got) return say('附近的都排進行程或去過了。再傳一次位置，我重新找。', true)
    return card({
        alt: `阿琵抽到：${got.title}`, kicker: `${titleOf(trip)}・阿琵抽籤`, title: got.title,
        body: [text(`${KIND_NAME[got.kind]}　${kmText(got.km)}`, { color: SOFT }), text(`從附近 ${near.length} 個裡抽的。還沒放進行程，要去的話到 App 排。`, { size: 'xs', color: SOFT })],
        footer: [button('開地圖', lotMap(got), 'primary'), button('打開 Easy Trip', appUrl(origin, '/today'))],
    })
}
