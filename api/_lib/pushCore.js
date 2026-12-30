/**
 * 旅途提醒（Web Push）共用邏輯：檢查前端送來的訂閱與提醒、組早安通知的天氣文字。
 * 純函式，方便單元測試（api/_lib/__tests__/pushCore.test.js）。
 */

import { guessCountry } from '../../shared/places.js'
import { HORIZON_DAYS, MAX_REMINDERS, REMINDER_KINDS, zonedParts } from '../../shared/reminders.js'

export { MAX_REMINDERS }

/** 瀏覽器用的推播服務：Chrome／Edge／Samsung、Firefox、Safari、Windows */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/

function isPushEndpoint(endpoint) {
    try {
        const u = new URL(endpoint)
        return u.protocol === 'https:' && !u.port && !u.username && !u.password && PUSH_HOSTS.test(u.hostname)
    } catch { return false }
}

/** 只接受瀏覽器 PushSubscription 的 JSON（https 端點、p256dh、auth） */
export function sanitizeSubscription(sub) {
    const endpoint = String(sub?.endpoint || '')
    const p256dh = String(sub?.keys?.p256dh || '')
    const auth = String(sub?.keys?.auth || '')
    if (!/^https:\/\/[^\s]{10,1000}$/.test(endpoint)) return null
    if (!isPushEndpoint(endpoint)) return null
    if (!/^[A-Za-z0-9_-]{40,200}$/.test(p256dh) || !/^[A-Za-z0-9_-]{8,60}$/.test(auth)) return null
    return { endpoint, keys: { p256dh, auth } }
}

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max)

/** 提醒：時間在現在到 60 天內、文字長度有限、網址只能是站內路徑 */
export function sanitizeReminders(list, now = Date.now()) {
    if (!Array.isArray(list)) return []
    const out = []
    for (const r of list.slice(0, MAX_REMINDERS)) {
        const at = Number(r?.at)
        if (!Number.isFinite(at) || at <= now - 60_000 || at > now + HORIZON_DAYS * 86400_000) continue
        if (!REMINDER_KINDS.includes(r?.kind)) continue
        const id = text(r.id, 60).replace(/[^A-Za-z0-9_-]/g, '')
        if (!id) continue
        const url = typeof r.url === 'string' && /^\/[A-Za-z0-9/_?=&-]{0,80}$/.test(r.url) ? r.url : '/today'
        const item = { id, kind: r.kind, at, title: text(r.title, 60), body: text(r.body, 160), url }
        if (r.kind === 'morning') {
            const lat = Number(r.lat), lng = Number(r.lng)
            if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) Object.assign(item, { lat, lng })
            if (/^\d{4}-\d{2}-\d{2}$/.test(String(r.date || ''))) item.date = r.date
        }
        out.push(item)
    }
    return out
}

/** 早安通知加上天氣：「☁️ 2°–9°，下午可能下雨（70%），記得帶傘」 */
export function weatherLine(w) {
    if (!w) return ''
    const icon = w.code === 0 ? '☀️' : w.code <= 3 ? '⛅' : w.code >= 71 && w.code <= 86 ? '❄️' : w.code >= 51 ? '🌧️' : '☁️'
    let line = `${icon} ${Math.round(w.min)}°–${Math.round(w.max)}°`
    if (w.rain != null && w.rain >= 50) line += `，降雨機率 ${w.rain}%，記得帶傘`
    return line
}

export async function fetchWeather(lat, lng, date, fetcher = fetch) {
    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}`
            + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${date}&end_date=${date}`
        const res = await fetcher(url, { signal: AbortSignal.timeout(4000) })
        if (!res.ok) return null
        const d = (await res.json())?.daily
        if (!d?.weather_code?.length) return null
        return { code: d.weather_code[0], max: d.temperature_2m_max[0], min: d.temperature_2m_min[0], rain: d.precipitation_probability_max?.[0] ?? null }
    } catch {
        return null
    }
}

/** 訂閱存放的文件 id（端點很長，取雜湊） */
export async function endpointId(endpoint) {
    const { createHash } = await import('node:crypto')
    return createHash('sha256').update(endpoint).digest('hex').slice(0, 32)
}

/** 在這個時間點，「每天 03:00（台灣）重排」該不該跑：3 點那一小時內、今天還沒跑過 */
export function dailyRecomputeDue(now, lastDate) {
    const { date, hour } = zonedParts(now, 'Asia/Taipei')
    return hour === 3 && lastDate !== date ? date : null
}

/** 從 Firestore 讀到的主文件與每天的文件，組回 buildReminders 要的資料 */
export function tripFromDocs(main, dayDocs) {
    const days = [...(dayDocs || [])]
        .sort((a, b) => (a?._i ?? 0) - (b?._i ?? 0))
        .map(d => ({ dateStr: d?.dateStr || '', events: Array.isArray(d?.events) ? d.events : [], ...(d?.lastTrain ? { lastTrain: d.lastTrain } : {}) }))
    return {
        title: String(main?.title || ''),
        startDate: String(main?.startDate || ''),
        // 沒設定目的地的從內容猜，猜不到視為日本，跟前端一樣
        destinationId: main?.settings?.destination?.id || guessCountry({ title: main?.title, days, currency: main?.settings?.currency }) || 'jp',
        // 在回收桶的行程當作沒有人，提醒就不會送
        memberIds: Array.isArray(main?.memberIds) && !main.trashed ? main.memberIds : [],
        days,
    }
}
