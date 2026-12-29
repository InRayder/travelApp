/**
 * 「帶出去」的文字與網址：傳到 LINE 的文字、Google 地圖整天路線。
 * 內容一律先經過 shared/takeout.js 的 outEvent，沒列在對外清單的欄位不會出現。
 */
import { legText, outEvent } from '../../shared/takeout.js'
import { distanceKm } from '../services/tripCheck'
import type { Day, Event, Transport } from '../stores/types'
import { isRoughPoint } from './gmapsPoint'
import { placeQuery } from './mapLink'
import type { SettlementTransfer } from './settlementUtil'
import { dayIsoDate } from './today'

const WEEK = '日一二三四五六'

/** 「1/7（四）」 */
export function dayLabel(startDate: string, index: number): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return `第 ${index + 1} 天`
    const iso = dayIsoDate(startDate, index)
    const [, m, d] = iso.split('-').map(Number)
    return `${m}/${d}（${WEEK[new Date(`${iso}T00:00:00Z`).getUTCDay()]}）`
}

/** 一天的行程，排成聊天室好讀的文字 */
export function dayText(title: string, startDate: string, day: Pick<Day, 'events'> | undefined, index: number): string {
    const lines = [`【${title || '我的行程'}】第 ${index + 1} 天 ${dayLabel(startDate, index)}`]
    const events = (day?.events || []).map(e => outEvent(e))
    if (!events.length) lines.push('', '這天還沒排行程')
    for (const e of events) {
        lines.push('')
        for (const t of e.transports || []) lines.push(`↓ ${legText(t)}`)
        lines.push([e.time, e.title].filter(Boolean).join(' '))
        if (e.location && e.location !== e.title) lines.push(`📍${e.location}`)
    }
    return lines.join('\n')
}

/** 結算結果：誰要給誰多少。不含收款帳號 */
export function settlementText(title: string, transfers: SettlementTransfer[], nameOf: (id: string) => string, symbol: string): string {
    return [`【${title || '我的行程'}】結算`, '', ...transfers.map(t => `${nameOf(t.from)} → ${nameOf(t.to)}：${symbol}${t.amount.toLocaleString('en-US')}`)].join('\n')
}

/** LINE 官方的分享網址，會打開 LINE 讓使用者自己選聊天室。只支援手機版 LINE。https://developers.line.biz/en/docs/line-login/using-line-url-scheme/ */
export const lineShareUrl = (text: string) => `https://line.me/R/share?text=${encodeURIComponent(text)}`

export type RouteMode = 'plan' | 'driving' | 'walking'
type TravelMode = 'walking' | 'driving' | 'transit'

export interface RouteLink {
    /** 依序經過的站名，頭尾是起點、終點 */
    stops: string[]
    mode: TravelMode
    url: string
}

/** 手機瀏覽器的 Google 地圖，起點和終點中間最多 3 站。https://developers.google.com/maps/documentation/urls/get-started */
const MAX_LEGS = 4
/** 沒填交通時，這個距離內當作走路 */
const WALK_KM = 1.2

const BY_TYPE: Record<Transport['type'], TravelMode | null> = {
    walk: 'walking', taxi: 'driving', drive: 'driving', public: 'transit', express: 'transit', ferry: 'transit', flight: null,
}

const hasPoint = (e: Event) => Number.isFinite(e.lat) && Number.isFinite(e.lng) && !isRoughPoint(e)
/** 是不是同一個地方：有座標就比座標，名稱寫法可能不一樣 */
const spotOf = (e: Event) => hasPoint(e) ? `${e.lat},${e.lng}` : placeQuery(e)

/** 這一段在 Google 地圖用什麼方式走；搭飛機回傳 null（地圖查不到） */
function legMode(from: Event, to: Event): TravelMode | null {
    const modes = (to.transports || []).filter(Boolean).map(t => BY_TYPE[t.type] ?? 'transit')
    if ((to.transports || []).some(t => t?.type === 'flight')) return null
    if (!modes.length) {
        const km = hasPoint(from) && hasPoint(to) ? distanceKm(from, to) : null
        return km !== null && km <= WALK_KM ? 'walking' : 'transit'
    }
    if (modes.includes('transit')) return 'transit'
    return modes.includes('driving') ? 'driving' : 'walking'
}

/**
 * 一天的站接成 Google 地圖路線。走路、開車每 5 站一段，前一段的終點是下一段的起點；
 * 大眾運輸在 Google 地圖不能加中途站，所以一段一個連結。
 */
export function routeLinks(events: Event[], mode: RouteMode = 'plan'): RouteLink[] {
    // 同一個地方連著兩筆（例如飯店寄行李、入住）只算一站
    const stops = events.filter(spotOf).filter((e, i, all) => !i || spotOf(all[i - 1]) !== spotOf(e))
    const groups: { mode: TravelMode; stops: Event[] }[] = []
    for (let i = 1; i < stops.length; i++) {
        const planned = legMode(stops[i - 1], stops[i])
        if (!planned) continue
        const m = mode === 'plan' ? planned : mode
        const last = groups[groups.length - 1]
        const joins = last && last.mode === m && m !== 'transit' && last.stops.length <= MAX_LEGS && last.stops[last.stops.length - 1] === stops[i - 1]
        if (joins) last.stops.push(stops[i])
        else groups.push({ mode: m, stops: [stops[i - 1], stops[i]] })
    }
    return groups.map((g) => {
        const q = new URLSearchParams({ api: '1', origin: placeQuery(g.stops[0]), destination: placeQuery(g.stops[g.stops.length - 1]), travelmode: g.mode })
        const middle = g.stops.slice(1, -1).map(e => placeQuery(e).replace(/\|/g, ' '))
        if (middle.length) q.set('waypoints', middle.join('|'))
        return { mode: g.mode, stops: g.stops.map(e => e.title || e.location), url: `https://www.google.com/maps/dir/?${q}` }
    })
}
