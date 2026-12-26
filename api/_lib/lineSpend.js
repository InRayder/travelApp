/**
 * 在 LINE 記帳：看懂「拉麵 1200」、排確認卡片、組成一筆記帳。
 * 純函式，不用 AI。按了「記下來」才會寫進行程（lineHandler.js）。
 */
import { addDays } from '../../shared/reminders.js'
import { say, text, tripClock, card, INK, SOFT, QUICK } from './lineCore.js'

const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)'
/** 寫在金額前後的幣別；「元」「塊」「$」看不出是哪一種，用行程預設的 */
const MONEY = [
    ['TWD', /^(?:nt\$?|twd|台幣|臺幣|新台幣|新臺幣)$/i], ['JPY', /^(?:¥|jpy|円|日圓|日元|日幣|yen)$/i], ['KRW', /^(?:₩|krw|韓元|韓圓|韓幣)$/i],
    ['USD', /^(?:us\$?|usd|美金|美元)$/i], ['THB', /^(?:฿|thb|泰銖)$/i], ['VND', /^(?:₫|vnd|越南盾)$/i], ['HKD', /^(?:hk\$?|hkd|港幣|港元)$/i],
    ['EUR', /^(?:€|eur|歐元)$/i], ['GBP', /^(?:£|gbp|英鎊)$/i], ['SGD', /^(?:s\$|sgd|新加坡幣|新幣)$/i], ['MYR', /^(?:rm|myr|令吉|馬幣)$/i], ['AUD', /^(?:a\$|aud|澳幣)$/i],
]
const BEFORE = '(nt\\$?|us\\$?|hk\\$|s\\$|a\\$|rm|[¥₩฿₫€£$]|(?:twd|jpy|krw|usd|thb|vnd|hkd|eur|gbp|sgd|myr|aud)(?![a-z]))?'
const AFTER = '(元|塊|塊錢|円|yen|日圓|日元|日幣|新?[台臺]幣|韓元|韓圓|韓幣|美金|美元|泰銖|越南盾|港幣|港元|歐元|英鎊|新加坡幣|新幣|令吉|馬幣|澳幣|twd|jpy|krw|usd|thb|vnd|hkd|eur|gbp|sgd|myr|aud)?'
const NAME_FIRST = new RegExp(`^(.*?)(\\s*)(?<![a-z])${BEFORE}\\s*${NUM}\\s*${AFTER}$`, 'i')
const MONEY_FIRST = new RegExp(`^${BEFORE}\\s*${NUM}\\s*${AFTER}\\s+(.+)$`, 'i')
export const MAX_AMOUNT = 100_000_000
const MAX_TITLE = 30

const codeOf = (s) => (s && MONEY.find(([, re]) => re.test(s))?.[0]) || ''

/** 「拉麵 1200」「1200 拉麵」「計程車 NT$300」；不像記帳就回 null */
export function readSpend(raw) {
    const t = String(raw || '').normalize('NFKC').trim().replace(/^記帳[\s:]*/, '')
    if (!t || t.length > 60 || /[\n\r]/.test(t)) return null
    let title, before, num, after
    const a = NAME_FIRST.exec(t)
    // 「10:30」「1/5」「2027-01-04」的最後一段不是錢；英文字和數字黏在一起的（B2）也不是
    if (a?.[1].trim() && !/[:/.\-~,+#]$/.test(a[1]) && (a[2] || !/\d$/.test(a[1])) && (a[2] || a[3] || a[5] || /[^\x00-\x7f]$/.test(a[1]))) [, title, , before, num, after] = a
    else {
        const b = MONEY_FIRST.exec(t)
        // 「10 點集合」「3 天」
        if (!b || /^[點点天月日個人號分樓位時]/.test(b[4])) return null
        ;[, before, num, after, title] = b
    }
    title = title.trim().replace(/[:,、]$/, '').slice(0, MAX_TITLE)
    const amount = Number(num.replace(/,/g, ''))
    if (!(amount > 0 && amount <= MAX_AMOUNT) || !/\p{L}|7-11/u.test(title)) return null
    return { title, amount, currency: codeOf(before) || codeOf(after) }
}

const CATEGORIES = [
    ['flight', '航班', /機票|飛機|航空|行李費/],
    ['stay', '住宿', /飯店|旅館|民宿|住宿|房費|酒店|hotel|hostel/i],
    ['transport', '交通', /計程車|uber|grab|taxi|地鐵|電車|新幹線|火車|高鐵|捷運|公車|巴士|車票|車資|加油|停車|租車|過路費|渡輪|船票|西瓜卡|suica|icoca|悠遊卡|交通/i],
    ['fun', '景點', /門票|入場|票券|樂園|水族館|博物館|美術館|展覽|體驗|溫泉|泡湯|纜車|動物園|城堡|神社|御守/],
    ['shop', '購物', /藥妝|唐吉|伴手禮|紀念品|衣服|鞋|包包|購物|超市|百貨|outlet|uniqlo|電器|玩具|扭蛋|公仔|網卡|sim/i],
]
/** 從名稱猜分類，猜不到當美食，跟 App 的預設一樣 */
export const categoryOf = (title) => CATEGORIES.find(([, , re]) => re.test(title))?.[0] || 'food'
const categoryName = (id) => CATEGORIES.find(c => c[0] === id)?.[1] || '美食'

const nameOf = (main, id) => String(main.travelerNames?.[id] ?? id).slice(0, 20)
const travelersOf = (main) => Array.isArray(main.travelers) ? main.travelers.filter(t => typeof t === 'string' && t) : []
const money = (main, code, n) => `${main.currencies?.[code]?.symbol || `${code} `}${n.toLocaleString('en-US')}`
export const canSpend = (main, uid) => main.ownerId === uid || (!!main.memberIds?.includes(uid) && main.members?.[uid]?.canExpense === true)

/** 這個帳號是哪位旅伴；認不出來回空字串，讓他自己選 */
export function payerOf(main, uid) {
    const all = travelersOf(main), m = main.members?.[uid]
    const linked = m?.travelerId || m?.traveler
    const id = linked && (all.includes(linked) ? linked : all.find(t => main.travelerNames?.[t] === linked))
    if (id) return id
    // 還沒連結旅伴：名單上有同名的、別人也沒認領，就是他（跟 App 一樣）
    const same = m?.name && all.find(t => nameOf(main, t) === m.name.trim())
    if (same && !Object.entries(main.members).some(([u, x]) => u !== uid && (x?.travelerId || x?.traveler) === same)) return same
    // 開行程時的預設名單第一位叫「我」，指的是擁有者；別人認領了就不算
    const self = main.ownerId === uid && all.find(t => nameOf(main, t) === '我')
    if (self && !Object.values(main.members || {}).some(x => (x?.travelerId || x?.traveler) === self)) return self
    return all.length === 1 ? all[0] : ''
}

/** 記在哪一天：旅途中是當地今天，出發前算第一天（跟 App 一樣），結束後算最後一天 */
function spendDate(trip, now, homeZone) {
    const { index } = tripClock(trip, now, homeZone)
    const [, m, d] = addDays(trip.startDate, Math.min(Math.max(index, 0), trip.days.length - 1)).split('-').map(Number)
    return `${m}/${d}`
}

const SPEND_HELP = '直接打名稱和金額就可以，例如：\n拉麵 1200\n計程車 NT$300\n1200 藥妝\n\n我會先給你看一次，按「記下來」才會記。'
export const spendHelp = () => say(SPEND_HELP, true)

/** 按鈕帶的資料；LINE 限制 300 字 */
const pack = (action, d) => `${action}:${JSON.stringify([d.id, d.tripId, d.title, d.amount, d.currency, d.date, d.payer])}`
export function unpack(data) {
    const m = /^(save|show):(\[.*\])$/s.exec(String(data || ''))
    if (!m) return null
    try {
        const [id, tripId, title, amount, currency, date, payer] = JSON.parse(m[2])
        const ok = /^\d{1,40}$/.test(id) && /^[A-Za-z0-9_-]{1,80}$/.test(tripId) && typeof title === 'string' && title && title.length <= MAX_TITLE
            && Number.isFinite(amount) && amount > 0 && amount <= MAX_AMOUNT && /^[A-Z]{3}$/.test(currency) && /^\d{1,2}\/\d{1,2}$/.test(date) && typeof payer === 'string'
        return ok ? { action: m[1], id, tripId, title, amount, currency, date, payer } : null
    } catch { return null }
}

const tap = (label, data, style) => ({ type: 'button', style, height: 'sm', ...(style === 'primary' ? { color: INK } : {}), action: { type: 'postback', label: label.slice(0, 20), data, displayText: label.slice(0, 100) } })
const line = (k, v) => ({ type: 'box', layout: 'horizontal', spacing: 'md', contents: [text(k, { flex: 0, size: 'sm', color: SOFT }), text(v, { size: 'sm' })] })

/** 不能記的原因；可以記回空字串 */
export function whyNot(main, uid, currency) {
    if (main.archivedAt) return '這趟已經封存了，不能記帳。要補記的話，請行程的擁有者先到 App 解除封存。'
    if (!canSpend(main, uid)) return '你在這趟不能記帳，請行程的擁有者幫你打開記帳權限。'
    if (main.settlement) return '這趟已經結算了。要再記的話，先到 App 的記帳頁取消結算。'
    if (!travelersOf(main).length) return '這趟還沒有旅伴名單，先到 App 的「設定 → 行程資訊」加上。'
    if (!main.currencies?.[currency]) return `這趟沒有 ${currency} 這個幣別，先到 App 的「設定 → 行程資訊」加上，再傳一次。`
    return ''
}

export const draftOf = (spend, { id, trip, main, uid, now, homeZone }) => ({
    id, tripId: trip.id, title: spend.title, amount: spend.amount, currency: spend.currency || main.settings?.currency || 'JPY',
    date: spendDate(trip, now, homeZone), payer: payerOf(main, uid),
})

const sideBySide = (buttons) => ({ type: 'box', layout: 'horizontal', spacing: 'sm', contents: buttons })
/** 兩個一排；單數時補一格空的，最後一顆才不會變寬 */
const pairs = (buttons) => Array.from({ length: Math.ceil(buttons.length / 2) }, (_, i) => {
    const two = buttons.slice(i * 2, i * 2 + 2)
    return sideBySide(two.length === 2 ? two : [...two, { type: 'box', layout: 'vertical', contents: [] }])
})

/** 確認卡片：還沒記，按了才記。不知道誰付的，就換成選人的樣子。群組的按鈕帶的資料不同，用 packer 換 */
export function spendCard(d, main, packer = pack) {
    const all = travelersOf(main)
    const more = Object.keys(main.currencies || {}).filter(c => c !== d.currency && /^[A-Z]{3}$/.test(c)).slice(0, 3)
        .map(c => tap(`改成 ${c}`, packer('show', { ...d, currency: c }), 'link'))
    if (d.payer && all.length > 1) more.unshift(tap('換人付', packer('show', { ...d, payer: '' }), 'link'))
    const save = d.payer ? [tap('記下來', packer('save', d), 'primary')]
        : pairs(all.slice(0, 12).map(p => tap(nameOf(main, p), packer('save', { ...d, payer: p }), 'secondary')))
    return card({
        alt: `記帳：${d.title} ${money(main, d.currency, d.amount)}，還沒記`,
        kicker: `記帳・${String(main.title || '我的行程').slice(0, 40)}`, title: d.title,
        body: [
            text(`${money(main, d.currency, d.amount)}（${d.currency}）`, { size: 'xl', weight: 'bold' }),
            line('分類', categoryName(categoryOf(d.title))), line('日期', d.date),
            ...(d.payer ? [line('付款', nameOf(main, d.payer))] : []),
            line('分攤', all.length > 1 ? `${all.length} 人平分` : nameOf(main, all[0])),
            d.payer ? text('還沒記。不對就不用理它，重傳一次就好。', { size: 'xs', color: SOFT }) : text('誰付的？按名字就記下來。', { weight: 'bold' }),
        ],
        footer: [...save, ...(more.length > 1 ? pairs(more) : more)],
    })
}

/** 寫進 trips/{id}/expenses 的內容，跟 App 自己記的長得一樣 */
export function expenseDoc(d, main, uid, now) {
    const at = new Date(now).toISOString()
    return {
        id: `line-${d.id}`, title: d.title, amount: d.amount, currency: d.currency, category: categoryOf(d.title), date: d.date,
        payer: d.payer, split: [], splitMethod: 'average', involved: travelersOf(main), customShares: {},
        _o: now, createdBy: uid, updatedAt: at, updatedBy: uid,
    }
}

export const payerOk = (d, main) => travelersOf(main).includes(d.payer)

/** 記好了；下面第一顆可以復原 */
export function savedReply(d, main) {
    const undo = { type: 'action', action: { type: 'postback', label: '復原', data: `undo:${d.tripId}/${d.id}`, displayText: '復原' } }
    return { ...say(`記好了：${d.title} ${money(main, d.currency, d.amount)}，${nameOf(main, d.payer)}付。\n要改分類或分攤，到 App 的記帳頁。`), quickReply: { items: [undo, ...QUICK.items] } }
}
export const readUndo = (data) => {
    const m = /^undo:([A-Za-z0-9_-]{1,80})\/(\d{1,40})$/.exec(String(data || ''))
    return m ? { tripId: m[1], id: m[2] } : null
}
