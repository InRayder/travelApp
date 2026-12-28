/**
 * LINE 阿琵的「集合」：看懂「17:30 鋼彈前面集合」「我到了」「會晚 10 分」，寫進 trips/{id}/meet。
 * 資料格式和誰能寫，跟 src/services/meet.ts、firestore.rules 一樣（成員、沒封存、最遠兩天）。
 */
import { randomUUID } from 'node:crypto'
import { addDays, zonedToUtc } from '../../shared/reminders.js'
import { spanOf } from '../../shared/takeout.js'
import { button, card, GOLD, mapUrl, QUICK, say, sayButton, SOFT, text, tripClock } from './lineCore.js'
import { isMeetOn, meetTime } from './meetCore.js'
import { memberName } from './pushActivity.js'

const NUMS = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 }
const PERIOD = '(凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|今晚|明早|明晚)?'
const CLOCK = new RegExp(`${PERIOD}\\s*(\\d{1,2})(?::(\\d{2})(?!\\d)|點(?:(半|整)|(\\d{1,2})分|([0-5]\\d)(?![\\d樓號]))?)`)
const AFTER = /(?:(\d{1,3})\s*分鐘?|(半)個?小時|(\d)\s*個?小時)[後后]/
const WORD = /集合|會合|碰面/
const ASKING = /[?嗎哪]|呢$|幾點|什麼|多久|時間/
const LEAD = /^(?:改(?:到|成|約|在)?|約(?:在)?|在|到(?![達著着站])|我們|大家|一起|[\s,，。、:：!！~～-])+/
const TAIL = /(?:吧|喔|哦|囉|啦|見|[\s,，。、:：!！~～-])+$/

const PERIODS = { am: /凌晨|清晨|早/, noon: /中午/, pm: /下午|傍晚|晚/ }

/** 沒寫早上下午的「5 點」有兩種可能；寫 05:00 或 17:00 就只有一種 */
function hours(period, raw) {
    const h = Number(raw)
    if (h > 24) return []
    if (PERIODS.am.test(period)) return [h === 12 ? 0 : h]
    if (PERIODS.noon.test(period)) return [h < 6 ? h + 12 : h]
    if (PERIODS.pm.test(period)) return [h === 12 && /晚/.test(period) ? 24 : h < 12 ? h + 12 : h]
    return h < 1 || h > 12 || raw.startsWith('0') ? [h] : h === 12 ? [12, 24] : [h, h + 12]
}

/**
 * 「17:30 鋼彈前面集合」→ { type: 'set', place, at }；place 空的是只改時間。
 * tz 是約的人現在所在的時區。不像在約、在回報就回 null。
 */
export function readMeet(raw, now, tz) {
    let t = String(raw || '').normalize('NFKC').trim()
    if (!t || t.length > 60 || /[\n\r]|https?:/.test(t)) return null
    if (/^我?(已經)?到了[!。~]*$/.test(t)) return { type: 'here' }
    const late = /^我?(?:應該|可能)?(?:會|要)?(?:晚到?|遲到)\s*(?:(\d{1,3})\s*分鐘?|(半)個?小時)?[!。~]*$/.exec(t)
    if (late && /晚到|遲到|\d|半/.test(t)) return { type: 'late', min: late[2] ? 30 : late[1] ? Math.min(60, Math.max(1, Number(late[1]))) : 0 }
    if (!WORD.test(t)) return null
    if (/^(取消|不用|不要)(集合|會合|碰面)了?$|^(集合|會合|碰面)取消了?$/.test(t)) return { type: 'cancel' }
    if (ASKING.test(t)) return null

    t = t.replace(/十[一二]?(?=點)|[一二兩三四五六七八九](?=點)/g, n => NUMS[n]).replace(/([二兩三四五])?十([一二三四五六七八九])?(?=分)/g, (_, a, b) => (a ? NUMS[a] : 1) * 10 + (b ? NUMS[b] : 0)).replace(/(\d)\s+點/g, '$1點')
    let at, found
    const soon = AFTER.exec(t)
    if (soon) {
        found = soon[0]
        at = now + (soon[2] ? 30 : soon[1] ? Number(soon[1]) : Number(soon[3]) * 60) * 60_000
    } else {
        const c = CLOCK.exec(t)
        if (!c) return null
        if (/後天|\d{1,2}\/\d{1,2}|(週|星期|禮拜)[一二三四五六日天]/.test(t)) return { type: 'far' }
        found = c[0]
        const period = c[1] || '', min = c[4] === '半' ? 30 : Number(c[3] || c[5] || c[6] || 0)
        if (min > 59) return null
        const today = tripDate(now, tz), tomorrow = /明天|明日|明早|明晚/.test(t), all = hours(period, c[2])
        if (!all.length) return null
        const when = (day, h) => zonedToUtc(addDays(today, day), h * 60 + min, tz)
        // 「明天 3 點」多半是下午
        if (tomorrow) at = when(1, all.length > 1 && all[0] < 6 ? all[1] : all[0])
        else {
            at = all.map(h => when(0, h)).find(x => x > now)
            if (!at && /今天|今日|今晚/.test(t)) return { type: 'past' }
            at ||= when(1, all[0])
        }
    }
    const place = t.replace(found, ' ').replace(WORD, ' ').replace(/今天|今日|明天|明日/g, ' ').replace(/\s+/g, ' ').replace(LEAD, '').replace(TAIL, '').slice(0, 60)
    return { type: 'set', place, at }
}

const tripDate = (now, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/** 約的人現在用哪裡的時間：還沒飛到、已經飛回來是家裡的，其他是當地的 */
export function hereZone(trip, now, homeZone) {
    const { tz, index, phase } = tripClock(trip, now, homeZone)
    if (phase !== 'during') return homeZone
    const flights = (i) => (trip.days[i]?.events || []).filter(e => e?.category === 'flight').map(e => spanOf(e, addDays(trip.startDate, i), tz)).filter(Boolean).sort((a, b) => a.start - b.start)
    const out = index === 0 && flights(0)[0], back = index > 0 && index === trip.days.length - 1 && flights(index).pop()
    return (out && now < out.end) || (back && now >= back.start) ? homeZone : tz
}

/** 行程裡有這一站就帶上位置，地圖才開得準 */
function pointOf(trip, place) {
    const hits = trip.days.flatMap(d => d.events || []).filter(e => Number.isFinite(e?.lat) && Number.isFinite(e.lng) && String(e.title || '').trim().length > 1 && place.includes(String(e.title).trim()))
    return hits.length ? { lat: hits[0].lat, lng: hits[0].lng } : {}
}

const titleOf = (main) => String(main.title || '我的行程').slice(0, 60)

/** 在哪、幾點、誰到了。replies 是 uid → 回報；name 是群組裡要先叫的名字 */
export function meetCard(main, m, replies, now, name = '', note = '') {
    const when = meetTime(m, now), min = Math.ceil((m.at - now) / 60_000)
    const left = min > 0 ? min < 100 ? `還有 ${min} 分鐘` : `還有 ${Math.round(min / 60)} 小時` : min > -1 ? '時間到了' : `過了 ${-min} 分鐘`
    const people = (main.memberIds || []).map(uid => {
        const r = replies[uid]?.meet === m.id ? replies[uid] : null
        return `${memberName(main, uid)}：${r?.s === 'here' ? '到了' : r?.s === 'late' ? `會晚 ${Number(r.min) || 10} 分` : '還沒回'}`
    })
    return card({
        alt: `${when} 集合：${String(m.place).slice(0, 60)}`, kicker: `${titleOf(main)}・集合`, title: `${when} 集合`,
        body: [
            text(String(m.place).slice(0, 60), { weight: 'bold' }), text(left, { color: GOLD, weight: 'bold' }),
            ...people.slice(0, 12).map(p => text(p, { size: 'xs', color: SOFT })), ...(note ? [text(note, { size: 'xs', color: SOFT })] : []),
        ],
        footer: [sayButton('我到了', `${name}我到了`, 'primary'), sayButton('會晚到', `${name}會晚到`), button('開地圖', mapUrl({ lat: m.lat, lng: m.lng, title: m.place }))],
    })
}

export const NO_MEET = '現在沒有約集合。要約的話，說「17:30 鋼彈前面集合」，把時間和地點換成你們的。'
const LATE = { ...say('會晚幾分鐘？'), quickReply: { items: [...[10, 20, 30].map(n => ({ type: 'action', action: { type: 'message', label: `${n} 分`, text: `會晚 ${n} 分` } })), ...QUICK.items] } }

/**
 * 約、改、取消、回報。權限和現在約的是哪一次，都在寫的當下重新看。
 * 回傳 { reply, kind }；kind 是要通知旅伴的種類，空的不通知
 */
export async function doMeet(db, trip, uid, want, { now, tz, homeZone, name = '' }) {
    if (want.type === 'far') return { reply: say('最遠只能約到明天。說「明天 9:00 大廳集合」就可以。', true) }
    if (want.type === 'past') return { reply: say('這個時間已經過了，換一個時間再說一次。', true) }
    const base = `trips/${trip.id}`, mainRef = db.doc(`${base}/meet/_main`)
    return db.runTransaction(async tx => {
        const [main, m] = await Promise.all([tx.get(db.doc(base)), tx.get(mainRef)]).then(all => all.map(s => s.data()))
        if (!main?.memberIds?.includes(uid)) return { reply: say('你不在這趟行程裡，請旅伴在 App 邀請你加入。', true) }
        if (main.archivedAt) return { reply: say('這趟已經封存了，不能約集合。', true) }
        const on = isMeetOn(m, now)
        if (want.type === 'set') {
            const place = want.place || (on ? m.place : '')
            if (!place) return { reply: say('要約在哪裡？連地點一起說，例如「17:30 鋼彈前面集合」。', true) }
            const next = { v: 1, id: randomUUID(), place, at: want.at, tz, by: uid, off: false, ...(want.place ? pointOf(trip, place) : Number.isFinite(m.lat) ? { lat: m.lat, lng: m.lng } : {}) }
            tx.set(mainRef, next)
            const zone = tz !== homeZone ? '時間是當地時間。' : ''
            return { reply: meetCard(main, next, {}, now, name, `${zone}要改就再說一次，不約了說「${name}取消集合」。`), kind: 'meet' }
        }
        if (!on) return { reply: say(NO_MEET, true) }
        if (want.type === 'cancel') {
            tx.set(mainRef, { ...m, by: uid, off: true })
            return { reply: say(`取消了，原本是 ${meetTime(m, now)}，${m.place}。`, true), kind: m.at > now ? 'meet' : '' }
        }
        if (want.type === 'late' && !want.min) return { reply: LATE }
        const others = await Promise.all(main.memberIds.filter(id => id !== uid).map(id => tx.get(db.doc(`${base}/meet/${id}`)).then(s => [id, s.data()])))
        const mine = { v: 1, meet: m.id, s: want.type, min: want.min || 0 }
        tx.set(db.doc(`${base}/meet/${uid}`), mine)
        return { reply: meetCard(main, m, { ...Object.fromEntries(others), [uid]: mine }, now, name), kind: want.type === 'late' ? 'meetlate' : '' }
    })
}
