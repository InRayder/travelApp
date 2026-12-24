/**
 * AI 現場重排（T3）：「晚了 1 小時／下雨了／腳好痠」一鍵重排今天剩下的行程。
 * 已經過去的站不動；AI 回傳每站的新時間、要拿掉的（放進備案）、可以加的替代點。
 */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Event } from '../stores/types'
import { foodLinkFor, isJapanTrip } from '../utils/foodLink'
import { aiKind, KIND_ENUM, KIND_HINT } from '../utils/placeKind'
import { upgradeTabelogLinks } from './tabelogLookup'

export type ReplanReason = 'late' | 'rain' | 'tired' | 'custom'

export const REPLAN_REASONS: { id: ReplanReason; label: string; icon: string; prompt: string }[] = [
    { id: 'late', label: '晚了 1 小時', icon: 'fa-solid fa-clock', prompt: '我們比預定晚了大約 1 小時，請把剩下的行程往後挪，排不下的拿掉（優先拿掉比較不重要、可以改天去的）。' },
    { id: 'rain', label: '下雨了', icon: 'fa-solid fa-umbrella', prompt: '下雨了，戶外行程不適合。請把戶外的換成附近的室內景點或延後，能保留的盡量保留。' },
    { id: 'tired', label: '腳好痠', icon: 'fa-solid fa-person-walking-arrow-loop-left', prompt: '大家腳很痠、很累，請減少步行與站數，加一個可以坐下休息的點（咖啡廳、足湯等），並讓晚上早點回住宿。' },
    { id: 'custom', label: '其他狀況', icon: 'fa-solid fa-comment-dots', prompt: '' },
]

export interface ReplanResult {
    summary: string
    /** 重排後今天剩下的行程（含新加的） */
    events: Event[]
    /** 拿掉、會移到備案的 */
    removed: { event: Event; reason: string }[]
}

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        summary: { type: Type.STRING, description: '一句話說明怎麼調整，40 字以內' },
        keep: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    no: { type: Type.INTEGER, description: '原本行程的編號' },
                    time: { type: Type.STRING, description: '新的開始時間 HH:MM' },
                    endTime: { type: Type.STRING, description: '新的結束時間 HH:MM，沒有就空字串' },
                },
                required: ['no', 'time'],
            },
        },
        drop: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: { no: { type: Type.INTEGER }, reason: { type: Type.STRING, description: '20 字以內' } },
                required: ['no', 'reason'],
            },
        },
        add: {
            type: Type.ARRAY,
            description: '新加的替代行程（例如雨天的室內景點、休息的咖啡廳），最多 3 個',
            items: {
                type: Type.OBJECT,
                properties: {
                    time: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    title: { type: Type.STRING },
                    localName: { type: Type.STRING, description: '餐廳才填：當地原文店名（日本寫日文店名），用來搜尋 Tabelog' },
                    link: { type: Type.STRING, description: '餐廳的官網（日本不用填）；不確定留空，不要編' },
                    location: { type: Type.STRING },
                    category: { type: Type.STRING, enum: ['fun', 'food', 'shop'] },
                    kind: { type: Type.STRING, enum: KIND_ENUM, description: KIND_HINT },
                    notes: { type: Type.STRING },
                },
                required: ['time', 'title', 'location', 'category', 'notes'],
            },
        },
    },
    required: ['summary', 'keep', 'drop', 'add'],
}

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/
const fix = (t: unknown) => {
    const m = HHMM.exec(String(t ?? '').trim())
    return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

/** 還沒開始的站（開始時間 >= 現在）才給 AI 重排；住宿與航班不動 */
export function remainingEvents(events: Event[], nowMin: number): Event[] {
    return events.filter(e => fix(e.time) && toMin(fix(e.time)) >= nowMin && e.category !== 'stay' && e.category !== 'flight')
}

export function normalizeReplan(raw: any, remaining: Event[], currency: string, japan = currency === 'JPY'): ReplanResult {
    const handled = new Set<number>()
    const events: Event[] = []
    const removed: ReplanResult['removed'] = []
    for (const d of Array.isArray(raw?.drop) ? raw.drop : []) {
        const i = Number(d?.no)
        if (!remaining[i] || handled.has(i)) continue
        handled.add(i)
        removed.push({ event: remaining[i], reason: String(d?.reason || '').slice(0, 60) })
    }
    for (const k of Array.isArray(raw?.keep) ? raw.keep : []) {
        const i = Number(k?.no)
        const time = fix(k?.time)
        if (!remaining[i] || handled.has(i) || !time) continue
        handled.add(i)
        const ev: Event = { ...remaining[i], time }
        const end = fix(k?.endTime)
        if (end && end > time) ev.endTime = end
        else delete ev.endTime
        events.push(ev)
    }
    // AI 沒提到的站：原樣保留
    remaining.forEach((e, i) => { if (!handled.has(i)) events.push({ ...e }) })
    for (const a of (Array.isArray(raw?.add) ? raw.add : []).slice(0, 3)) {
        const time = fix(a?.time)
        const title = String(a?.title || '').trim().slice(0, 80)
        if (!time || !title) continue
        const ev: Event = {
            id: crypto.randomUUID(),
            title,
            location: String(a?.location || title).slice(0, 120),
            category: ['fun', 'food', 'shop'].includes(a?.category) ? a.category : 'fun',
            time,
            cost: 0,
            currency,
            notes: String(a?.notes || '').slice(0, 300),
        }
        Object.assign(ev, aiKind(a?.kind, ev))
        const end = fix(a?.endTime)
        if (end && end > time) ev.endTime = end
        if (ev.category === 'food') {
            const aiLink = /^https?:\/\/[^\s]+\.[^\s]+$/.test(String(a?.link || '')) ? String(a.link).slice(0, 300) : ''
            const link = foodLinkFor({ japan, title, localName: String(a?.localName || '').trim(), aiLink })
            if (link) ev.link = link
        }
        events.push(ev)
    }
    events.sort((x, y) => x.time.localeCompare(y.time))
    return { summary: String(raw?.summary || '').slice(0, 120), events, removed }
}

export async function replanToday(ctx: {
    config?: AiCallConfig | null
    place: string
    nowTime: string
    reason: ReplanReason
    customText?: string
    weather?: string
    remaining: Event[]
    stay?: Event | null
    currency: string
    signal?: AbortSignal
}): Promise<ReplanResult> {
    const r = REPLAN_REASONS.find(x => x.id === ctx.reason)
    const situation = ctx.reason === 'custom' ? (ctx.customText || '').trim() : `${r?.prompt}${ctx.customText?.trim() ? `\n補充：${ctx.customText.trim()}` : ''}`
    const list = ctx.remaining.map((e, i) => `${i}. ${e.time}${e.endTime ? '-' + e.endTime : ''} ${e.title}（${e.location || ''}）${e.notes ? '：' + e.notes.slice(0, 60) : ''}`).join('\n')
    const prompt = [
        `我們正在 ${ctx.place} 旅行，現在 ${ctx.nowTime}。`,
        `狀況：${situation}`,
        ctx.weather ? `今天天氣：${ctx.weather}` : '',
        ctx.stay ? `今晚住 ${ctx.stay.title}（${ctx.stay.location}）。` : '',
        '',
        '[今天剩下的行程，編號從 0 開始]',
        list,
        '',
        '請重排：keep 是保留的站與新時間，drop 是拿掉的（會放進備案），add 是新加的替代點（附近、實際存在的地方）。',
        `時間都要在 ${ctx.nowTime} 之後、依序不重疊，要留交通時間；注意營業時間。全部用台灣繁體中文。`,
    ].filter(Boolean).join('\n')
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: SCHEMA, feature: 'replan', signal: ctx.signal, timeoutMs: 45_000 })
    const result = normalizeReplan(raw, ctx.remaining, ctx.currency, isJapanTrip({ currency: ctx.currency, place: ctx.place }))
    // 新加的日本餐廳換成真正的 Tabelog 店家頁（查不到保留搜尋連結）
    await upgradeTabelogLinks(result.events.filter(e => !ctx.remaining.some(r => r.id === e.id)), [ctx.place], ctx.signal)
    return result
}
