/**
 * 旅途提醒：從行程算出要推播的時間點。前端（src/utils/reminders.ts）與伺服器（api/_lib/pushHandler.js）共用。
 * 純 JS、不依賴其他檔案，型別寫在 reminders.d.ts。
 *
 * 時間用目的地的時區算（出發前在台灣訂好的提醒，到日本也會在當地時間響）；
 * 出發前、回國後的提醒（預訂期限、回顧）用「家裡」的時區（預設台灣）。
 */

/** 所有提醒種類（伺服器只接受這些） */
export const REMINDER_KINDS = ['morning', 'leave', 'evening', 'checkout', 'lastTrain', 'reserve', 'deadline', 'recap']

/** 一次最多排幾則、最遠排幾天（更遠的靠每天重排補上） */
export const MAX_REMINDERS = 200
export const HORIZON_DAYS = 60

/** 末班車：最後一班前幾分鐘提醒 */
export const LAST_TRAIN_MINUTES = 40
/** 退房：退房時間前幾分鐘；沒填退房時間就在 09:30 提醒 */
export const CHECKOUT_MINUTES = 45

export const DEFAULT_PREFS = {
    morning: true, leave: true, evening: true,
    checkout: true, lastTrain: true, reserve: true, deadline: true, recap: true,
    /** 旅伴動態：不是排程提醒，事情發生時由 api/_lib/pushActivity.js 送 */
    companions: true,
    leaveMinutes: 15,
}

/** 只留認得的欄位，缺的用預設值 */
export function normalizePrefs(p) {
    const out = { ...DEFAULT_PREFS }
    if (!p || typeof p !== 'object') return out
    for (const k of [...REMINDER_KINDS, 'companions']) if (typeof p[k] === 'boolean') out[k] = p[k]
    const m = Number(p.leaveMinutes)
    if ([10, 15, 20, 30].includes(m)) out.leaveMinutes = m
    return out
}

const ZONES = {
    jp: 'Asia/Tokyo', kr: 'Asia/Seoul', th: 'Asia/Bangkok', vn: 'Asia/Ho_Chi_Minh', hk: 'Asia/Hong_Kong',
    sg: 'Asia/Singapore', my: 'Asia/Kuala_Lumpur', us: 'America/Los_Angeles', gb: 'Europe/London',
    fr: 'Europe/Paris', de: 'Europe/Berlin', it: 'Europe/Rome', es: 'Europe/Madrid', au: 'Australia/Sydney', tw: 'Asia/Taipei',
}

export const HOME_ZONE = 'Asia/Taipei'

/** 時區字串能不能用 */
export function validTimeZone(tz) {
    if (typeof tz !== 'string' || !tz || tz.length > 60) return false
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz })
        return true
    } catch {
        return false
    }
}

/** 目的地的時區；自訂目的地用 fallback（前端傳裝置時區，伺服器傳使用者存的家裡時區） */
export function destinationTimeZone(destinationId, fallback) {
    if (destinationId && ZONES[destinationId]) return ZONES[destinationId]
    if (validTimeZone(fallback)) return fallback
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || HOME_ZONE
    } catch {
        return HOME_ZONE
    }
}

/** 某時區的「YYYY-MM-DD」加上 minutes 分鐘，是 UTC 幾點（毫秒） */
export function zonedToUtc(isoDate, minutes, timeZone) {
    const [y, m, d] = isoDate.split('-').map(Number)
    const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    })
    const offsetAt = (t) => {
        const parts = Object.fromEntries(fmt.formatToParts(new Date(t)).map(p => [p.type, p.value]))
        return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) - t
    }
    const first = guess - offsetAt(guess)
    return guess - offsetAt(first)
}

/** 某個時間點在這個時區是哪一天（YYYY-MM-DD）與幾點（0–23） */
export function zonedParts(t, timeZone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
    }).formatToParts(new Date(t)).map(p => [p.type, p.value]))
    return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) }
}

export function addDays(iso, n) {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
const HM = /^(\d{1,2}):(\d{2})$/

/** 「09:17」→ 557；格式不對回傳 null */
export function hmToMinutes(t) {
    const m = HM.exec(String(t || '').trim())
    if (!m) return null
    const h = Number(m[1]), min = Number(m[2])
    if (h > 29 || min > 59) return null
    return h * 60 + min
}

const pad = (n) => String(n).padStart(2, '0')
/** 分鐘 → 「23:41」（超過 24 小時的顯示成隔天的時間） */
export const minutesToHm = (n) => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`
const shortDate = (iso) => {
    const [, m, d] = iso.split('-').map(Number)
    return `${m}/${d}`
}
const clip = (s, n) => {
    const v = String(s || '').trim()
    return v.length > n ? v.slice(0, n - 1) + '…' : v
}

/** 出發時間：有交通就用第一段的出發時間，否則用行程時間 */
function departMinutes(e) {
    const t = (e.transports || []).find(x => x && x.dep)?.dep || e.time
    return hmToMinutes(t)
}

/** 末班：回住宿那段交通的班次表裡最晚的一班（凌晨 4 點前算前一天的深夜） */
export function lastDeparture(t) {
    if (!t || !Array.isArray(t.schedules) || !t.schedules.length) return null
    const late = (v) => {
        const n = hmToMinutes(v)
        return n === null ? null : n < 4 * 60 ? n + 24 * 60 : n
    }
    const times = [t.dep, ...t.schedules.map(s => s && s.dep)].map(late).filter(n => n !== null)
    return times.length ? Math.max(...times) : null
}

const RESERVE_CATS = ['food', 'fun', 'shop']

/**
 * 算出整趟行程的提醒（只留還沒到、60 天內的，最多 200 則）：
 * - morning 07:30：今天天氣（伺服器送出時查）與第一站；在日本的最後一天多一句退稅
 * - leave：每站出發前 N 分鐘
 * - evening 21:30：記帳、今天最喜歡哪一站；在日本的最後一晚改提醒把退稅的東西放一起
 * - checkout：退房前 45 分鐘（沒填時間 09:30）
 * - lastTrain：回住宿的末班前 40 分鐘（「今天」頁查到的末班，或回住宿那段交通的班次表）
 * - reserve：已訂、有時間的餐廳／景點：前一天 20:00 與開始前 60 分鐘
 * - deadline：免費取消期限、待訂截止日的前 3 天與前 1 天 09:00（家裡時區）
 * - recap：回國隔天 20:00（家裡時區）
 *
 * @param {object} [extra] { title: 行程名稱, homeZone: 家裡時區 }
 */
export function buildReminders(days, startDate, timeZone, prefs, now = Date.now(), extra = {}) {
    if (!startDate || !ISO.test(startDate) || !Array.isArray(days)) return []
    const p = normalizePrefs(prefs)
    const home = validTimeZone(extra.homeZone) ? extra.homeZone : HOME_ZONE
    const out = []
    const seenStay = new Set()

    days.forEach((day, i) => {
        const date = addDays(startDate, i)
        const all = Array.isArray(day?.events) ? day.events : []
        const events = all.filter(e => e && e.time).sort((a, b) => String(a.time).localeCompare(String(b.time)))
        const tag = `Day ${i + 1}`
        // 日本退稅要在託運行李前辦：回國前一晚（收行李時）和當天早上提醒
        const taxDay = timeZone === ZONES.jp ? days.length - 1 - i : -1

        if (p.morning) {
            const first = events[0]
            const spot = events.find(e => e.lat && e.lng)
            out.push({
                id: `m-${date}`, kind: 'morning', at: zonedToUtc(date, 7 * 60 + 30, timeZone),
                title: `早安！${tag}`,
                body: (first ? `第一站 ${first.time} ${first.title}，共 ${events.length} 站` : '今天沒有排行程，自由活動')
                    + (taxDay === 0 ? '。有要退稅的，託運行李前先辦' : ''),
                url: '/today', ...(spot ? { lat: spot.lat, lng: spot.lng } : {}), date,
            })
        }

        if (p.leave) {
            events.forEach((e, k) => {
                const dep = departMinutes(e)
                if (dep === null || k === 0 && dep < 8 * 60 && !e.transports?.length) return
                const how = e.transports?.[0]
                const via = how?.line || how?.company || ''
                out.push({
                    id: `l-${date}-${k}`, kind: 'leave', at: zonedToUtc(date, Math.max(0, dep - p.leaveMinutes), timeZone),
                    title: `${p.leaveMinutes} 分鐘後出發`,
                    body: `下一站：${e.title}${via ? `（${via}${how?.dep ? ` ${how.dep}` : ''}）` : ''}`,
                    url: '/today',
                })
            })
        }

        if (p.evening) {
            out.push({
                id: `e-${date}`, kind: 'evening', at: zonedToUtc(date, 21 * 60 + 30, timeZone),
                title: '今天辛苦了',
                body: taxDay === 1 ? '明天回國，要退稅的東西、收據和護照先放一起，託運行李前要辦' : '記一下今天的花費，順便選出今天最喜歡的一站吧',
                url: '/today',
            })
        }

        all.forEach((e, k) => {
            if (!e) return
            // 退房：同一間住宿在很多天都有一站時只提醒一次
            const s = e.stayInfo
            if (p.checkout && e.category === 'stay' && s && ISO.test(s.endDate || '')) {
                const key = `${e.title}|${s.endDate}`
                if (!seenStay.has(key)) {
                    seenStay.add(key)
                    const co = hmToMinutes(s.checkOut)
                    out.push({
                        id: `co-${s.endDate}-${i}-${k}`, kind: 'checkout',
                        at: zonedToUtc(s.endDate, co === null ? 9 * 60 + 30 : Math.max(0, co - CHECKOUT_MINUTES), timeZone),
                        title: co === null ? '今天退房' : `${minutesToHm(co)} 退房`,
                        body: `${clip(e.title, 40)}：記得帶護照、充電器，拿寄放的行李`,
                        url: '/today',
                    })
                }
            }

            // 預約：前一天晚上、開始前 1 小時
            const b = e.booking
            const start = hmToMinutes(e.time)
            if (p.reserve && b?.status === 'booked' && start !== null && RESERVE_CATS.includes(e.category)) {
                const code = b.code ? `（確認碼 ${clip(b.code, 20)}）` : ''
                out.push({
                    id: `rv1-${date}-${k}`, kind: 'reserve', at: zonedToUtc(addDays(date, -1), 20 * 60, timeZone),
                    title: '明天有預約',
                    body: `明天 ${minutesToHm(start)} 預約：${clip(e.title, 40)}${code}`,
                    url: '/today',
                })
                out.push({
                    id: `rv2-${date}-${k}`, kind: 'reserve', at: zonedToUtc(date, Math.max(0, start - 60), timeZone),
                    title: '1 小時後的預約',
                    body: `${minutesToHm(start)} ${clip(e.title, 40)}${code}`,
                    url: '/today',
                })
            }

            // 預訂期限：前 3 天、前 1 天的早上
            if (p.deadline && b && (b.status === 'booked' || b.status === 'todo')) {
                const items = []
                if (ISO.test(b.freeCancelUntil || '')) items.push(['c', b.freeCancelUntil, `「${clip(e.title, 30)}」${shortDate(b.freeCancelUntil)} 前可免費取消`, '/?bookings=cancel'])
                if (b.status === 'todo' && ISO.test(b.deadline || '')) items.push(['d', b.deadline, `「${clip(e.title, 30)}」還沒訂，${shortDate(b.deadline)} 截止`, '/?bookings=todo'])
                for (const [t, until, body, url] of items) {
                    for (const before of [3, 1]) {
                        out.push({
                            id: `dl${t}${before}-${date}-${k}`, kind: 'deadline', at: zonedToUtc(addDays(until, -before), 9 * 60, home),
                            title: before === 1 ? '預訂期限：明天' : `預訂期限：剩 ${before} 天`,
                            body, url,
                        })
                    }
                }
            }
        })

        // 末班車：「今天」頁查到或填的優先；否則看這天最後一站是住宿、那段交通有填班次
        if (p.lastTrain) {
            let last = null, via = '', to = '住宿'
            const saved = day?.lastTrain
            const savedAt = saved ? hmToMinutes(saved.time) : null
            if (savedAt !== null) {
                last = savedAt < 4 * 60 ? savedAt + 24 * 60 : savedAt
                via = [saved.line, saved.from ? `${saved.from}上車` : ''].filter(Boolean).join('・')
            } else {
                const back = [...events].reverse().find(e => e.category === 'stay')
                const seg = back?.transports?.find(t => lastDeparture(t) !== null)
                if (seg) {
                    last = lastDeparture(seg)
                    via = seg.line || seg.company || ''
                    to = back.title
                }
            }
            if (last !== null) {
                out.push({
                    id: `lt-${date}`, kind: 'lastTrain', at: zonedToUtc(date, last - LAST_TRAIN_MINUTES, timeZone),
                    title: `末班車 ${minutesToHm(last)}`,
                    body: `回${clip(to, 20)}的末班 ${minutesToHm(last)}${via ? `（${clip(via, 30)}）` : ''}，${LAST_TRAIN_MINUTES} 分鐘後`,
                    url: '/today',
                })
            }
        }
    })

    // 回顧：回國隔天 20:00
    if (p.recap && days.length) {
        const name = clip(extra.title, 30)
        out.push({
            id: `rc-${addDays(startDate, days.length)}`, kind: 'recap', at: zonedToUtc(addDays(startDate, days.length), 20 * 60, home),
            title: '旅程回顧做好了',
            body: `${name ? `「${name}」` : '這趟旅程'}${days.length} 天的回顧做好了，來看看`,
            url: '/recap',
        })
    }

    const until = now + HORIZON_DAYS * 86400_000
    return out.filter(r => r.at > now && r.at <= until).sort((a, b) => a.at - b.at).slice(0, MAX_REMINDERS)
}
