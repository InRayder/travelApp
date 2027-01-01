/**
 * 想去池 → 行程（P3）：AI 依旅伴的票數，把「想去」的攻略排進現有行程。
 * 想去的人多的優先、有人最想去的優先；排不下的列出原因。一次呼叫。
 */
import { historyPrompt } from '../utils/experience'
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Day, Event, Guide } from '../stores/types'
import { aiKind, KIND_ENUM, KIND_HINT } from '../utils/placeKind'

export interface PoolCandidate {
    key: string
    guide: Guide
    love: number
    must: number
    /** 不想去的幾個人 */
    no?: number
}

export interface PoolPlacement {
    key: string
    dayIndex: number
    time: string
    category: Event['category']
    kind?: Event['kind']
    reason: string
}

export interface PoolPlan {
    placements: PoolPlacement[]
    skipped: { key: string; reason: string }[]
}

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        placements: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    id: { type: Type.INTEGER, description: '候選景點編號' },
                    dayIndex: { type: Type.INTEGER, description: '排在第幾天（0 起算）' },
                    time: { type: Type.STRING, description: 'HH:MM' },
                    category: { type: Type.STRING, enum: ['fun', 'food', 'shop'] },
                    kind: { type: Type.STRING, enum: KIND_ENUM, description: KIND_HINT },
                    reason: { type: Type.STRING, description: '為什麼排這天這時間，30 字以內' },
                },
                required: ['id', 'dayIndex', 'time', 'category', 'reason'],
            },
        },
        skipped: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: { id: { type: Type.INTEGER }, reason: { type: Type.STRING } },
                required: ['id', 'reason'],
            },
        },
    },
    required: ['placements', 'skipped'],
}

export function daySummary(days: Day[]): string {
    return days.map((d, i) => {
        const evs = (d.events || []).map(e => `${e.time}${e.endTime ? '-' + e.endTime : ''} ${e.title}（${e.location || ''}）`).join('；')
        return `第 ${i} 天 ${d.dateStr}：${evs || '（空白）'}`
    }).join('\n')
}

export function normalizePoolPlan(raw: any, candidates: PoolCandidate[], dayCount: number): PoolPlan {
    const used = new Set<number>()
    const placements: PoolPlacement[] = []
    for (const p of Array.isArray(raw?.placements) ? raw.placements : []) {
        const id = Number(p?.id)
        const c = candidates[id]
        const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(p?.time || '').trim())
        if (!c || used.has(id) || !Number.isInteger(p?.dayIndex) || p.dayIndex < 0 || p.dayIndex >= dayCount || !m) continue
        used.add(id)
        const category = ['fun', 'food', 'shop'].includes(p?.category) ? p.category : 'fun'
        placements.push({
            key: c.key,
            dayIndex: p.dayIndex,
            time: `${m[1].padStart(2, '0')}:${m[2]}`,
            category,
            ...aiKind(p?.kind, { title: c.key, location: c.guide.location?.name, category }),
            reason: String(p?.reason || '').slice(0, 80),
        })
    }
    const skipped: PoolPlan['skipped'] = []
    for (const s of Array.isArray(raw?.skipped) ? raw.skipped : []) {
        const c = candidates[Number(s?.id)]
        if (c && !used.has(Number(s.id))) {
            used.add(Number(s.id))
            skipped.push({ key: c.key, reason: String(s?.reason || '').slice(0, 80) })
        }
    }
    candidates.forEach((c, i) => { if (!used.has(i)) skipped.push({ key: c.key, reason: 'AI 沒有排進去' }) })
    placements.sort((a, b) => a.dayIndex - b.dayIndex || a.time.localeCompare(b.time))
    return { placements, skipped }
}

export async function planFromPool(ctx: { config?: AiCallConfig | null; place: string; days: Day[]; candidates: PoolCandidate[]; signal?: AbortSignal; history?: string }): Promise<PoolPlan> {
    const list = ctx.candidates.map((c, i) => {
        const votes = [c.must ? `最想去 ${c.must} 票` : '', c.love ? `想去 ${c.love} 票` : '', c.no ? `不想去 ${c.no} 票` : ''].filter(Boolean).join('、') || '還沒人投票'
        return `${i}. ${c.key}（${c.guide.location?.name || '地點未填'}）${votes}${c.guide.tips ? `；小撇步：${c.guide.tips.slice(0, 80)}` : ''}`
    }).join('\n')
    const prompt = [
        `我們要去 ${ctx.place}，旅伴在「想去池」投票選了這些景點，請把它們排進現有行程。`,
        '',
        '[目前行程]',
        daySummary(ctx.days),
        '',
        '[想去池候選，編號從 0 開始]',
        list,
        '',
        '規則：',
        '- 「最想去」的盡量全部排進去，其次依想去的票數；有人不想去的排後面，沒人投票的只有順路又有空檔才排。',
        '- 排在同一區、順路的那天，時間放進空檔，不要跟現有行程重疊；不要動現有行程。',
        '- 注意公休日與營業時間；排不下的放 skipped 並說明原因（例如「這幾天都不順路」）。',
        '- reason 用台灣繁體中文。',
        ...(ctx.history ? ['', historyPrompt(ctx.history)] : []),
    ].join('\n')
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: SCHEMA, feature: 'pool-plan', signal: ctx.signal, timeoutMs: 55_000 })
    return normalizePoolPlan(raw, ctx.candidates, ctx.days.length)
}
