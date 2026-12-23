/**
 * AI 行程體檢（P4）：出發前把整趟掃一遍，列出問題，能修的附「一鍵修正」。
 *
 * 兩段：
 * - 本機檢查（即時、不用 AI）：時間重疊、交通來不及、走路太遠、太早太晚、一天塞太多、沒排午餐
 * - AI 檢查（按了才跑，1 次）：公休日、營業時間、要預約、季節性關閉
 * 修正後本機檢查會自動重算；AI 的結果對不到站點（被刪掉）就不顯示。
 */
import { Type, generateJson, type AiCallConfig, type Schema } from './geminiClient'
import type { Day, Event, Transport } from '../stores/types'
import { addMinutes, diffMinutes, parseTime } from '../utils/time'

export type IssueKind = 'overlap' | 'tight' | 'walk' | 'early' | 'late' | 'packed' | 'meal' | 'closed' | 'hours' | 'reserve' | 'other' | 'disliked'

export type CheckFix =
    | { kind: 'shift'; label: string; time: string }
    | { kind: 'transport'; label: string; type: Transport['type'] }
    | { kind: 'backup'; label: string }

export interface CheckIssue {
    id: string
    dayIndex: number
    eventId?: string
    kind: IssueKind
    /** warn：建議處理；info：提醒一下 */
    level: 'warn' | 'info'
    title: string
    detail: string
    fix?: CheckFix
    source: 'local' | 'ai'
}

export const ISSUE_META: Record<IssueKind, { icon: string; label: string }> = {
    overlap: { icon: 'fa-solid fa-clock-rotate-left', label: '時間重疊' },
    tight: { icon: 'fa-solid fa-person-running', label: '交通來不及' },
    walk: { icon: 'fa-solid fa-shoe-prints', label: '走太遠' },
    early: { icon: 'fa-solid fa-sun', label: '太早' },
    late: { icon: 'fa-solid fa-moon', label: '太晚' },
    packed: { icon: 'fa-solid fa-layer-group', label: '太滿' },
    meal: { icon: 'fa-solid fa-utensils', label: '沒排午餐' },
    closed: { icon: 'fa-solid fa-door-closed', label: '公休' },
    hours: { icon: 'fa-solid fa-store-slash', label: '營業時間' },
    reserve: { icon: 'fa-solid fa-ticket', label: '要預約' },
    other: { icon: 'fa-solid fa-circle-info', label: '提醒' },
    disliked: { icon: 'fa-solid fa-thumbs-down', label: '踩雷過' },
}

const MOVING = new Set(['flight', 'transport', 'stay'])
/** 走路超過這麼多分鐘就建議改搭車 */
export const WALK_LIMIT_MIN = 25
const WALK_M_PER_MIN = 75

export function distanceKm(a: { lat?: number; lng?: number }, b: { lat?: number; lng?: number }): number | null {
    if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null
    const R = 6371
    const dLat = ((b.lat - a.lat) * Math.PI) / 180
    const dLng = ((b.lng - a.lng) * Math.PI) / 180
    const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
    return 2 * R * Math.asin(Math.sqrt(s))
}

/** 前往這站的交通要花幾分鐘（出發時間早於行程開始的段落；沒填 dep 的段落也算） */
export function travelMinutes(e: Event): number {
    return (e.transports || [])
        .filter(t => !t.dep || !e.time || diffMinutes(t.dep, e.time) > 0)
        .reduce((s, t) => s + (t.duration || (t.dep && t.arr ? Math.max(0, diffMinutes(t.dep, t.arr)) : 0)), 0)
}

const roundUp5 = (t: string) => {
    const m = parseTime(t)
    return addMinutes('00:00', Math.ceil(m / 5) * 5)
}

/** 整站往後挪（時間、結束時間、交通時刻一起動） */
export function shiftedEvent(e: Event, newTime: string): Partial<Event> {
    const delta = diffMinutes(e.time, newTime)
    const mv = (t?: string) => (t ? addMinutes(t, delta) : t)
    return {
        time: newTime,
        ...(e.endTime ? { endTime: mv(e.endTime) } : {}),
        ...(e.transports?.length ? { transports: e.transports.map(t => ({ ...t, ...(t.dep ? { dep: mv(t.dep) } : {}), ...(t.arr ? { arr: mv(t.arr) } : {}) })) } : {}),
    }
}

const floor5 = (m: number) => Math.floor(m / 5) * 5
const ceil5 = (m: number) => Math.ceil(m / 5) * 5
/** 往後挪最晚挪到這裡；再晚就不動，留給使用者判斷 */
const LATEST_SHIFT = 23 * 60 + 30

/**
 * AI 排好的一天交出前先「過體檢」：照 localChecks 的同一套規則把來不及到、時間重疊、走太遠先修掉。
 * - 來不及到：先把上一站縮短一點（最多縮到原本的 2/3、至少留 30 分鐘），還不夠再把這站往後挪，後面的站跟著順延
 * - 航班不動：下一站是航班時，只縮上一站
 * - 走路超過 WALK_LIMIT_MIN 分鐘：改成搭大眾運輸（分鐘數照舊）
 * 回傳修好的行程與調整了幾站。
 */
export function settleDay(input: Event[]): { events: Event[]; adjusted: number } {
    const events = [...input].sort((a, b) => a.time.localeCompare(b.time)).map(e => ({ ...e }))
    const changed = new Set<number>()
    for (let i = 1; i < events.length; i++) {
        const a = events[i - 1]
        let b = events[i]
        if (!a.time || !b.time) continue
        // 走太遠：只有一段走路、而且分鐘數明確超過上限
        const ts = b.transports || []
        if (ts.length === 1 && ts[0].type === 'walk' && (ts[0].duration || 0) > WALK_LIMIT_MIN) {
            b = events[i] = { ...b, transports: [{ ...ts[0], type: 'public', note: ts[0].note || `走路要 ${ts[0].duration} 分鐘，改搭車` }] }
            changed.add(i)
        }
        const hasEnd = !!a.endTime && diffMinutes(a.time, a.endTime) > 0
        // 沒有結束時間的站只在被前面順延、順序顛倒時才處理
        const end = hasEnd ? parseTime(a.endTime!) : parseTime(a.time)
        const travel = travelMinutes(b)
        let late = end + travel - parseTime(b.time)
        if (late <= 0 || (!hasEnd && parseTime(b.time) >= parseTime(a.time))) continue
        // 先縮上一站（航班、住宿不縮）
        if (hasEnd && a.category !== 'flight' && a.category !== 'stay') {
            const start = parseTime(a.time)
            const dur = end - start
            const minDur = b.category === 'flight' ? 15 : Math.max(30, Math.ceil((dur * 2) / 3))
            const target = parseTime(b.time) - travel
            const newEnd = target >= start + minDur ? Math.max(start + minDur, floor5(target)) : start + minDur
            if (newEnd < end) {
                a.endTime = addMinutes('00:00', newEnd)
                changed.add(i - 1)
                late = newEnd + travel - parseTime(b.time)
            }
        }
        if (late <= 0 || b.category === 'flight') continue
        const newStart = ceil5(parseTime(b.time) + late)
        if (newStart > LATEST_SHIFT) continue
        events[i] = { ...b, ...shiftedEvent(b, addMinutes('00:00', newStart)) }
        changed.add(i)
    }
    return { events, adjusted: changed.size }
}

export function localChecks(days: Day[]): CheckIssue[] {
    const out: CheckIssue[] = []
    days.forEach((day, di) => {
        const events = [...(day.events || [])].sort((a, b) => a.time.localeCompare(b.time))
        const add = (i: Omit<CheckIssue, 'id' | 'dayIndex' | 'source'>) => out.push({ ...i, id: `${di}:${i.kind}:${i.eventId || ''}`, dayIndex: di, source: 'local' })

        for (let i = 1; i < events.length; i++) {
            const a = events[i - 1]
            const b = events[i]
            if (!b.id || !a.time || !b.time) continue
            // 時間重疊／交通來不及：上一站有結束時間才判斷
            if (a.endTime && diffMinutes(a.time, a.endTime) > 0) {
                const travel = travelMinutes(b)
                const need = addMinutes(a.endTime, travel)
                const late = diffMinutes(b.time, need)
                if (late > 0 && parseTime(need) < 23 * 60 + 30) {
                    const fixTime = roundUp5(need)
                    const overlap = diffMinutes(b.time, a.endTime) > 0
                    add({
                        kind: overlap ? 'overlap' : 'tight',
                        level: 'warn',
                        eventId: b.id,
                        title: overlap ? `「${a.title}」到 ${a.endTime}，跟「${b.title}」${b.time} 重疊` : `來不及到「${b.title}」`,
                        detail: overlap
                            ? `上一站還沒結束，下一站就開始了${travel ? `，中間還要移動 ${travel} 分鐘` : ''}。`
                            : `「${a.title}」${a.endTime} 結束，移動要 ${travel} 分鐘，最快 ${need} 才到，比預定晚 ${late} 分鐘。`,
                        fix: { kind: 'shift', label: `改成 ${fixTime} 開始`, time: fixTime },
                    })
                }
            }
            // 走太遠
            const walk = (b.transports || []).find(t => t.type === 'walk')
            if (walk && (b.transports || []).length === 1) {
                const km = distanceKm(a, b)
                const mins = walk.duration || (km != null ? Math.round((km * 1.3 * 1000) / WALK_M_PER_MIN) : 0)
                if (mins > WALK_LIMIT_MIN) {
                    add({
                        kind: 'walk', level: 'warn', eventId: b.id,
                        title: `走到「${b.title}」要 ${mins} 分鐘`,
                        detail: `${km != null ? `距離上一站約 ${km.toFixed(1)} 公里，` : ''}走路太累，建議搭車。`,
                        fix: { kind: 'transport', label: '改搭大眾運輸', type: 'public' },
                    })
                }
            }
        }

        for (const e of events) {
            if (!e.id || MOVING.has(e.category)) continue
            if (e.time && e.time < '07:00') {
                add({ kind: 'early', level: 'info', eventId: e.id, title: `「${e.title}」${e.time} 開始`, detail: '這麼早大部分地方還沒開，確認一下營業時間。' })
            } else if (e.time >= '22:30' && e.category !== 'food') {
                add({ kind: 'late', level: 'info', eventId: e.id, title: `「${e.title}」${e.time} 才開始`, detail: '這麼晚多半已經關了，回住宿的車也要確認。', fix: { kind: 'backup', label: '移到備案' } })
            }
        }

        const stops = events.filter(e => !MOVING.has(e.category))
        if (stops.length > 8) {
            add({ kind: 'packed', level: 'info', title: `一天排了 ${stops.length} 站`, detail: '有點趕，可以把比較沒那麼想去的移到備案。' })
        }
        const span = stops.length >= 3 && stops[0].time <= '11:30' && stops[stops.length - 1].time >= '14:00'
        if (span && !stops.some(e => e.category === 'food' && e.time >= '10:30' && e.time <= '14:30')) {
            add({ kind: 'meal', level: 'info', title: '中午沒排吃飯', detail: '10:30–14:30 之間沒有美食行程，記得留時間吃午餐。' })
        }
    })
    return out
}

// ---------- AI：公休、營業時間、預約 ----------

const AI_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        issues: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    day: { type: Type.INTEGER, description: '第幾天（1 起算）' },
                    title: { type: Type.STRING, description: '有問題的站名，跟清單一字不差' },
                    kind: { type: Type.STRING, enum: ['closed', 'hours', 'reserve', 'other'] },
                    message: { type: Type.STRING, description: '問題與建議，40 字以內，例如「週一公休，建議改到第 3 天」' },
                    suggestTime: { type: Type.STRING, description: '如果改時間就能解決，建議的開始時間 HH:MM；不然留空' },
                },
                required: ['day', 'title', 'kind', 'message'],
            },
        },
    },
    required: ['issues'],
}

const WEEK = '日一二三四五六'
export function dayDate(startDate: string, i: number): string {
    const d = new Date(startDate + 'T00:00:00')
    if (Number.isNaN(d.getTime())) return ''
    d.setDate(d.getDate() + i)
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（週${WEEK[d.getDay()]}）`
}

export function aiCheckPrompt(days: Day[], startDate: string, place: string): string {
    const lines: string[] = []
    days.forEach((d, i) => {
        const stops = (d.events || []).filter(e => !MOVING.has(e.category))
        if (!stops.length) return
        lines.push(`第 ${i + 1} 天 ${dayDate(startDate, i)}`)
        for (const e of stops.slice(0, 15)) lines.push(`- ${e.time}${e.endTime ? `–${e.endTime}` : ''} ${e.title}${e.location && e.location !== e.title ? `（${e.location}）` : ''}`)
    })
    return [
        `你是熟悉${place || '當地'}的旅遊規劃師，幫旅客檢查下面的行程。`,
        '只找這幾種「確定」的問題：公休日（closed，日期已附星期）、到達時還沒開或已經關門（hours）、需要事先預約或買票不然進不去（reserve）、季節性關閉或冬季縮短營業等（other）。',
        '不確定的不要列，沒問題就回傳空陣列。不要重複提醒交通或時間重疊（另外檢查過）。',
        'title 要跟清單上的站名一字不差；如果換個時間就能解決，suggestTime 填建議的開始時間。全部用台灣繁體中文。',
        '',
        lines.join('\n'),
    ].join('\n')
}

export function matchAiIssues(raw: any, days: Day[]): CheckIssue[] {
    const list = Array.isArray(raw?.issues) ? raw.issues : []
    const out: CheckIssue[] = []
    for (const it of list.slice(0, 30)) {
        const di = Number(it?.day) - 1
        const day = days[di]
        if (!day) continue
        const title = String(it?.title || '').trim()
        if (!title) continue
        const ev = day.events.find(e => e.title === title) || day.events.find(e => e.title.includes(title) || title.includes(e.title))
        if (!ev?.id) continue
        const kind = (['closed', 'hours', 'reserve', 'other'] as const).includes(it?.kind) ? it.kind as IssueKind : 'other'
        const message = String(it?.message || '').trim().slice(0, 120)
        const t = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(it?.suggestTime || '')) ? String(it.suggestTime) : ''
        const fix: CheckFix | undefined = t && t !== ev.time ? { kind: 'shift', label: `改成 ${t} 開始`, time: t }
            : kind === 'closed' ? { kind: 'backup', label: '移到備案' } : undefined
        out.push({
            id: `ai:${di}:${ev.id}:${kind}`, dayIndex: di, eventId: ev.id, kind,
            level: kind === 'reserve' ? 'info' : 'warn',
            title: `「${ev.title}」${ISSUE_META[kind].label}`,
            detail: message, fix, source: 'ai',
        })
    }
    return out
}

export async function aiCheck(days: Day[], ctx: { startDate: string; place: string; config?: AiCallConfig | null; signal?: AbortSignal }): Promise<CheckIssue[]> {
    const raw = await generateJson<any>({ config: ctx.config, prompt: aiCheckPrompt(days, ctx.startDate, ctx.place), schema: AI_SCHEMA, feature: 'trip-check', signal: ctx.signal, timeoutMs: 55_000 })
    return matchAiIssues(raw, days)
}
