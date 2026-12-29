/**
 * 群組早報：旅途中每天早上 7:30 左右，在群組貼今天的重點。預設關著，要有人開。
 *
 * 這是阿琵唯一會主動傳的訊息，會用到官方帳號每月的免費則數（照群組人數算）。
 * 用到免費額度的 75% 就停，問牠還是會回。由 /api/push?action=tick 的排程順便送（pushHandler.js）。
 *
 * 記在 lineGroups/{群組編號的 sha256}：morning、chatId（要主動傳才需要群組編號，關掉就刪）、morningSent（上次送的日期）。
 */
import { addDays, destinationTimeZone, zonedParts, zonedToUtc } from '../../shared/reminders.js'
import { card, dayTitle, eventsOf, GOLD, say, sayButton, SOFT, text, tripClock, validStart } from './lineCore.js'
import { canEditTrip, NAME } from './lineGroup.js'
import { hereZone } from './lineMeet.js'
import { bigAlerts, dayWeather } from './lineTrip.js'
import { loadTrip } from './myTrips.js'

const FROM = 7 * 60 + 30
/** 排程有時會晚；過了這個時間就不送了，已經出門 */
const UNTIL = 10 * 60
const USE_UP_TO = 0.75
const BROADCAST_MS = 20_000

export const readMorning = (t) => /^(開啟|打開|開|關掉|關閉|關|取消|停)?(每天|每日)?早報$/.test(t) ? { on: /^(開|打開)/.test(t) ? true : /^(關|取消|停)/.test(t) ? false : null } : null

/** 那裡今天幾號、早報的時間到了沒、還來不來得及 */
const clock = (now, tz) => {
    const { date } = zonedParts(now, tz), begun = now >= zonedToUtc(date, FROM, tz)
    return { date, begun, due: begun && now < zonedToUtc(date, UNTIL, tz) }
}
const short = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}`
export const morningReady = () => !!(process.env.CRON_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)

/** 群組裡說「開早報」「關早報」。link 是說的人連接的帳號，沒連接是空的 */
export async function setMorning(groupRef, { group, trip, link, on, chatId, now }) {
    if (on === null) return say(group.morning ? `早報開著，旅途中每天早上 7:30 左右會傳。不想收了，說「${NAME} 關早報」。` : `早報沒有開。能編輯行程的人說「${NAME} 開早報」，旅途中每天早上 7:30 左右我會傳今天的重點。`)
    if (!on) {
        if (group.morning) await groupRef.set(without(group))
        return say(group.morning ? '關掉了，之後不會再傳。要問我還是可以。' : '早報本來就沒有開。')
    }
    if (!link) return say('要先認得你才能開：加我好友，再到 App 的「設定 → 已連接的服務 → 連接 LINE」。')
    if (!canEditTrip(trip.main, link.uid)) return say('要能編輯這趟行程的人才能開早報。')
    if (!morningReady()) return say('這個網站還沒開通早報。')
    const { date, begun } = clock(now, hereZone(trip, now, group.homeZone)), last = addDays(trip.startDate, trip.days.length - 1)
    // 今天的時間過了就從明天開始，免得一開就跳出來
    const first = begun ? addDays(date, 1) : date, from = first < trip.startDate ? trip.startDate : first
    if (from > last) return say('這趟快結束了，沒有早報可以傳了。')
    await groupRef.set({ ...group, morning: true, chatId, morningSent: begun ? date : '' })
    return say(`好，從 ${short(from)} 開始，每天早上 7:30 左右傳今天的重點，旅程結束就停。不想收了，說「${NAME} 關早報」。`)
}
const without = ({ morning, chatId, morningSent, ...rest }) => rest

/** 一張早報；那天沒有行程也會傳，只是比較短 */
export async function morningCard(trip, index, now) {
    const date = addDays(trip.startDate, index), all = eventsOf(trip.days[index]), first = all.find(e => e.time)
    const dinner = all.filter(e => e.category === 'food' && e.time >= '17:00').pop()
    const [weather, alerts] = await Promise.all([dayWeather(trip, index, date).catch(() => ''), bigAlerts(trip, index, now).catch(() => [])])
    const count = all.length ? `今天 ${all.length} 站${dinner ? `，晚餐是${String(dinner.title || '').slice(0, 30)}` : ''}` : '今天沒有排行程，自由活動'
    return {
        ...card({
            alt: `早安，${dayTitle(trip, index)}`, kicker: `${String(trip.title || '我的行程').slice(0, 40)}・早安`, title: dayTitle(trip, index),
            body: [
                ...alerts, ...(first ? [text(`${first.time} 第一站：${String(first.title || '').slice(0, 40)}`, { weight: 'bold', color: GOLD })] : []),
                text(count), ...(weather ? [text(weather, { color: SOFT })] : []),
            ],
            footer: [sayButton('看整天', `${NAME} 今天`, 'primary'), sayButton('關早報', `${NAME} 關早報`)],
        }), quickReply: undefined,
    }
}

const get = async (path, token) => {
    const res = await fetch(`https://api.line.me/v2/bot/${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Error(`line ${path.split('/')[0]} ${res.status}`)
    return res.json()
}

/** 這個月還能主動傳幾則；沒有上限的方案回 Infinity */
async function budget(token) {
    const [plan, used] = await Promise.all([get('message/quota', token), get('message/quota/consumption', token)])
    return plan.type === 'limited' ? Math.floor(plan.value * USE_UP_TO) - used.totalUsage : Infinity
}

/** 排程每次都會來；到時間、今天還沒送的才送。回傳送了幾個群組 */
export async function sendMornings(db, now = Date.now(), token = process.env.LINE_CHANNEL_ACCESS_TOKEN || '') {
    if (!token) return 0
    const started = Date.now(), groups = (await db.collection('lineGroups').where('morning', '==', true).get()).docs
    let left = null, sent = 0
    for (const d of groups) {
        if (Date.now() - started > BROADCAST_MS) break
        try {
            const group = d.data(), main = (await db.doc(`trips/${group.tripId}`).get()).data()
            if (!group.chatId || !canEditTrip(main, group.uid) || !validStart(main.startDate) || main.archivedAt) continue
            const due = await dueDay(db, group, main, now)
            if (!due) continue
            const kind = group.chatId.startsWith('R') ? 'room' : 'group'
            const people = Number((await get(`${kind}/${group.chatId}/members/count`, token)).count) || 0
            left ??= await budget(token)
            if (!people || people > left) {
                console.log('line morning skipped: quota')
                continue
            }
            const message = await morningCard(due.trip, due.index, now)
            // 先記下來再送：寧可少一則，不要重複。剛好被關掉就不送
            const mine = await db.runTransaction(async tx => {
                const g = (await tx.get(d.ref)).data()
                if (!g?.morning || g.morningSent === due.date || g.tripId !== group.tripId) return false
                tx.set(d.ref, { ...g, morningSent: due.date })
                return true
            })
            if (!mine) continue
            left -= people
            const res = await fetch('https://api.line.me/v2/bot/message/push', {
                method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ to: group.chatId, messages: [message] }), signal: AbortSignal.timeout(8000),
            })
            if (res.ok) sent++
            else console.error('line morning failed', res.status, (await res.text()).slice(0, 200))
        } catch (e) {
            console.error('line morning failed', String(e?.message || e).slice(0, 200))
        }
    }
    return sent
}

/** 這個群組現在該不該送；不用送回 null。先看日期再讀每天的內容，平常幾乎不花讀取 */
async function dueDay(db, group, main, now) {
    const zones = [group.homeZone, destinationTimeZone(main.settings?.destination?.id || 'jp', group.homeZone)]
    if (now < Date.parse(main.startDate) - 86400_000 || !zones.some(z => clock(now, z).due)) return null
    const trip = await loadTrip(db, group.tripId, main)
    if (!trip.days.length || tripClock(trip, now, group.homeZone).phase === 'after') return null
    const { date, due } = clock(now, hereZone(trip, now, group.homeZone)), index = Math.round((Date.parse(date) - Date.parse(trip.startDate)) / 86400_000)
    return due && index >= 0 && index < trip.days.length && group.morningSent !== date ? { trip, index, date } : null
}
