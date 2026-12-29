/**
 * LINE 阿琵：看懂訊息、從行程找答案、排成 LINE 的卡片。
 * 純函式，方便單元測試（api/_lib/__tests__/lineCore.test.js）。不用 AI，只認固定的關鍵字。
 *
 * 放進卡片的欄位一律經過 shared/takeout.js 的 outEvent，確認碼、花費、備註不會出去。
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { addDays, destinationTimeZone, HOME_ZONE, zonedParts } from '../../shared/reminders.js'
import { stopMapUrl } from '../../shared/mapLink.js'
import { legText, outEvent, spanOf } from '../../shared/takeout.js'

/** 沒有容易看錯的 0、1、I、L、O */
export const CODE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE = new RegExp(`^(?:連接\\s*([${CODE_CHARS}]{4})[-\\s]?([${CODE_CHARS}]{4})|([${CODE_CHARS}]{4})-([${CODE_CHARS}]{4}))$`)

/** 簽章是對原始內容算的，不能先 JSON.parse 再轉回來 */
export function validSignature(raw, signature, secret) {
    if (!secret || !signature) return false
    const want = createHmac('sha256', secret).update(raw).digest()
    const got = Buffer.from(String(signature), 'base64')
    return got.length === want.length && timingSafeEqual(got, want)
}

const ASKS = [
    // 「明天集合」「今天抽晚餐」問的是集合和抽籤，所以放前面
    ['meet', /集合/],
    ['lot', /抽.{0,3}(籤|早餐|午餐|晚餐|宵夜|吃|咖啡|甜點|下午茶|景點|去哪|哪玩|哪裡玩)/],
    ['weather', /天氣|氣溫|下雨|警報/],
    ['taxi', /計程車|給司機/],
    ['back', /回(飯店|旅館|民宿|酒店|住宿)|末班/],
    ['near', /附近/],
    ['next', /下一站|下個行程|接下來/],
    ['stay', /住哪|住宿|飯店|旅館/],
    ['tomorrow', /明天|明日/],
    ['today', /今天|今日/],
]

/** 文字訊息要做什麼：連接、中斷、存連結、問行程，都不是就給說明 */
export function readText(text) {
    const t = String(text || '').trim()
    const code = CODE.exec(t.toUpperCase())
    if (code) return { type: 'code', code: (code[1] || code[3]) + (code[2] || code[4]) }
    const url = /https?:\/\/[^\s"'<>，。「」]+/.exec(t)?.[0]
    if (url) return { type: 'link', url: url.slice(0, 1000), text: t.replace(url, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) }
    if (t === '中斷') return { type: 'unlink' }
    if (/^(換|切換|選|我的)行程$/.test(t)) return { type: 'trips' }
    if (/^(加入|旅伴)?群組$/.test(t)) return { type: 'groups' }
    // 長的文字多半是貼上來的內容，剛好有「今天」也不是在問行程
    const ask = t.length <= 15 && ASKS.find(([, re]) => re.test(t))
    return ask ? { type: 'ask', ask: ask[0] } : { type: 'help' }
}

/** 檔案能不能收：跟「匯入訂單」認得的一樣 */
export function fileKind(name) {
    return /\.pdf$/i.test(name) ? 'pdf' : /\.ics$/i.test(name) ? 'ics' : /\.(jpe?g|png|webp|heic)$/i.test(name) ? 'image' : ''
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
export const validStart = (iso) => ISO.test(iso || '') && !Number.isNaN(Date.parse(iso))
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400_000)
const shortDate = (iso) => {
    const [, m, d] = iso.split('-').map(Number)
    return `${m}/${d}（${'日一二三四五六'[new Date(iso).getUTCDay()]}）`
}

/** 這趟現在走到哪：當地今天是哪一天、是第幾天（0 起算，可能是負的或超過） */
export function tripClock(trip, now, homeZone = HOME_ZONE) {
    const tz = destinationTimeZone(trip.destinationId, homeZone)
    const today = zonedParts(now, tz).date
    const index = dayDiff(trip.startDate, today)
    return { tz, today, index, phase: index < 0 ? 'before' : index >= trip.days.length ? 'after' : 'during' }
}

/** 要回答哪一趟：正在進行的 → 最近要出發的 → 最近結束的 */
export function pickTrip(trips, now, homeZone) {
    const at = trips.filter(t => validStart(t.startDate) && t.days.length).map(trip => ({ trip, ...tripClock(trip, now, homeZone) }))
    const by = (phase, dir) => at.filter(x => x.phase === phase).sort((a, b) => dir * a.trip.startDate.localeCompare(b.trip.startDate))[0]
    return (by('during', -1) || by('before', 1) || by('after', -1))?.trip || null
}

export const eventsOf = (day) => [...(day?.events || [])].filter(Boolean).sort((a, b) => String(a.time || '99').localeCompare(String(b.time || '99')))

export const nextStop = (trip, tz, now) => trip.days
    .flatMap((d, i) => eventsOf(d).map(e => ({ e, i, start: spanOf(e, addDays(trip.startDate, i), tz)?.start })))
    .filter(x => x.start > now)
    .sort((a, b) => a.start - b.start)[0]

/** 某一晚住哪：看住宿填的日期，沒填日期就看那天有沒有住宿的站 */
export function stayOn(trip, index) {
    const night = addDays(trip.startDate, index)
    const stays = trip.days.flatMap((d, i) => eventsOf(d).filter(e => e.category === 'stay').map(e => ({ e, i })))
    return stays.find(({ e }) => ISO.test(e.stayInfo?.startDate || '') && ISO.test(e.stayInfo.endDate || '') && e.stayInfo.startDate <= night && night < e.stayInfo.endDate)
        || stays.filter(s => s.i === index && !/退房/.test(s.e.title || '')).pop()
}

// ---------- LINE 訊息 ----------

export const INK = '#2E2C29'
export const SOFT = '#6E695F', GOLD = '#8A6A00'
/** LINE 不收空字串，太長的先剪掉 */
export const text = (s, more = {}) => ({ type: 'text', text: String(s || '').trim().slice(0, 300) || '未命名', wrap: true, color: INK, size: 'sm', ...more })
// primary 的 color 是底色，字固定是白的
export const button = (label, uri, style = 'link') => ({ type: 'button', style, height: 'sm', ...(style === 'primary' ? { color: INK } : {}), action: { type: 'uri', label, uri } })

/** 按了等於替他傳一句話。群組裡也認得出是誰按的，要知道是誰的按鈕都用這種 */
export const sayButton = (label, words, style = 'link') => ({ ...button(label, '', style), action: { type: 'message', label, text: words } })

/** 手機底部的快速按鈕，每次回覆都帶著 */
export const QUICK = { items: ['今天', '下一站', '住哪', '明天', '天氣', '回飯店', '附近', '花多少', '要買什麼', '換行程'].map(t => ({ type: 'action', action: { type: 'message', label: t, text: t } })) }

export const say = (t, quick = false) => ({ type: 'text', text: t, ...(quick ? { quickReply: QUICK } : {}) })

export function card({ alt, kicker, title, body, footer }) {
    return {
        type: 'flex', altText: alt.slice(0, 390), quickReply: QUICK,
        contents: {
            type: 'bubble',
            header: { type: 'box', layout: 'vertical', backgroundColor: '#F3E7CA', paddingAll: '16px', contents: [text(kicker, { size: 'xs', color: GOLD }), text(title, { size: 'lg', weight: 'bold' })] },
            body: { type: 'box', layout: 'vertical', spacing: 'md', paddingAll: '16px', contents: body },
            footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: footer },
        },
    }
}

/** 行程裡的一站：順序跟 App 的「導航」一樣，要給整站（outEvent 沒有地圖連結）。LINE 的按鈕網址最長 1000 字 */
export const stopMap = (e) => {
    const url = stopMapUrl(e)
    return url.length <= 1000 ? url : stopMapUrl({ title: String(e.mapName || e.location || e.title || '').slice(0, 80) })
}
/** 約集合這種「就在這個點」的：有位置用位置 */
export const mapUrl = (e) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(Number.isFinite(e.lat) && Number.isFinite(e.lng) ? `${e.lat},${e.lng}` : String(e.location || e.title || '').slice(0, 80))}`
/** 用外面的瀏覽器開：LINE 裡面的瀏覽器沒有登入，Google 也不讓人在那裡登入 */
export const appUrl = (origin, path) => `${origin}${path}${path.includes('?') ? '&' : '?'}openExternalBrowser=1`

const row = (e) => ({
    type: 'box', layout: 'horizontal', spacing: 'md',
    contents: [
        text(e.time || '－', { flex: 0, weight: 'bold', color: GOLD }),
        { type: 'box', layout: 'vertical', contents: [text(e.title, { weight: 'bold' }), ...(e.transports || []).slice(0, 2).map(t => text(legText(t), { size: 'xs', color: SOFT }))] },
    ],
})

const MAX_ROWS = 12

export const dayTitle = (trip, index) => `Day ${index + 1}　${shortDate(addDays(trip.startDate, index))}`

function dayCard(trip, index, kicker, origin) {
    const all = eventsOf(trip.days[index]).map(e => outEvent(e))
    const title = dayTitle(trip, index)
    const body = all.slice(0, MAX_ROWS).map(row)
    if (!all.length) body.push(text('這天沒有排行程，自由活動'))
    if (all.length > MAX_ROWS) body.push(text(`還有 ${all.length - MAX_ROWS} 站，打開 App 看`, { size: 'xs', color: SOFT }))
    return card({ alt: `${title}：${all.map(e => e.title).join('、') || '自由活動'}`, kicker, title, body, footer: [button('打開 Easy Trip', appUrl(origin, '/'))] })
}

function stopCard(trip, { e: raw, i }, kicker, origin) {
    const e = outEvent(raw)
    const when = `Day ${i + 1}　${shortDate(addDays(trip.startDate, i))}${e.time ? `　${e.time}` : ''}`
    const body = [text(when, { weight: 'bold', color: GOLD })]
    if (e.location && e.location !== e.title) body.push(text(e.location, { color: SOFT }))
    body.push(...(e.transports || []).slice(0, 4).map(t => text(legText(t), { size: 'xs', color: SOFT })))
    return card({ alt: `${kicker}：${e.title}`, kicker, title: e.title, body, footer: [button('開地圖', stopMap(raw), 'primary'), button('打開 Easy Trip', appUrl(origin, '/'))] })
}

/** 「換行程」的選單；current 是空字串時代表阿琵自己挑 */
export function tripMenu(trips, current) {
    const item = (label, data, on) => ({ type: 'button', style: 'link', height: 'sm', action: { type: 'postback', label: `${on ? '✓ ' : ''}${label}`.slice(0, 20), data, displayText: label.slice(0, 100) } })
    return card({
        alt: '選要看哪一趟行程', kicker: '換行程', title: '要看哪一趟？',
        body: [text('選了之後都看這一趟，結束後會換回自動。', { size: 'xs', color: SOFT })],
        footer: [
            ...trips.map(t => item(`${Number(t.startDate.slice(5, 7))}/${Number(t.startDate.slice(8))} ${t.title || '我的行程'}`, `trip=${t.id}`, t.id === current)),
            item('自動挑最近的', 'trip=', !current),
            { type: 'separator' },
            { type: 'button', style: 'link', height: 'sm', action: { type: 'message', label: '給 LINE 群組看', text: '群組' } },
        ],
    })
}

/** 住宿只講哪幾天和在哪裡；第一天怎麼去、幾點放行李，後面幾晚問的時候用不到 */
function stayCard(trip, { e: raw, i }, kicker, origin) {
    const { startDate, endDate } = raw.stayInfo || {}
    const e = outEvent(raw)
    const when = ISO.test(startDate || '') && ISO.test(endDate || '') ? `${shortDate(startDate)}入住，${shortDate(endDate)}退房` : `Day ${i + 1}　${shortDate(addDays(trip.startDate, i))}`
    const body = [text(when, { weight: 'bold', color: GOLD })]
    if (e.location && e.location !== e.title) body.push(text(e.location, { color: SOFT }))
    return card({ alt: `${kicker}：${e.title}`, kicker, title: e.title, body, footer: [button('開地圖', stopMap(raw), 'primary'), button('打開 Easy Trip', appUrl(origin, '/'))] })
}

/** 回答一個問題，回傳一則 LINE 訊息 */
export function answer(ask, trip, { now = Date.now(), origin, homeZone }) {
    const { tz, index, phase } = tripClock(trip, now, homeZone)
    const name = String(trip.title || '我的行程').slice(0, 60)
    if (phase === 'after') return say(`「${name}」已經結束了。排好下一趟再來問我。`, true)
    const left = phase === 'before' ? `，還有 ${-index} 天出發` : ''

    if (ask === 'next') {
        const next = nextStop(trip, tz, now)
        return next ? stopCard(trip, next, `${name}・下一站${left}`, origin) : say('後面沒有填時間的站了。', true)
    }
    const shown = Math.max(0, index) + (ask === 'tomorrow' && phase === 'during' ? 1 : 0)
    if (ask === 'stay') {
        const stay = stayOn(trip, shown)
        if (!stay && phase === 'during' && shown === trip.days.length - 1) return say('今天是最後一天，沒有排住宿。', true)
        return stay ? stayCard(trip, stay, `${name}・${phase === 'before' ? `第一晚住這裡${left}` : '今晚住這裡'}`, origin)
            : say(`${phase === 'before' ? '第一晚' : '今晚'}還沒填住宿。到 App 的行程加一站「住宿」，我就知道了。`, true)
    }
    if (shown >= trip.days.length) return say(`今天是「${name}」的最後一天，明天沒有行程了。`, true)
    return dayCard(trip, shown, `${name}${left}`, origin)
}
