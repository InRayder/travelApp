/**
 * 智慧清單的「AI 再補充」：規則清單之外，請 AI 依這趟的景點、季節、活動補幾項容易忘的東西。
 */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import { CATEGORY_ORDER, norm, seasonLabel, type TemplateCtx, type TemplateItem } from '../data/checklistTemplates'

export interface ChecklistAiInput {
    place: string
    ctx: TemplateCtx
    /** 行程裡的景點、活動名稱 */
    stops: string[]
    /** 已經在清單或範本裡的項目（不要重複） */
    existing: string[]
}

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        items: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    text: { type: Type.STRING, description: '要帶或要做的事，20 字以內' },
                    category: { type: Type.STRING, enum: [...CATEGORY_ORDER] },
                    why: { type: Type.STRING, description: '為什麼需要，對應到行程的哪一站或情境，15 字以內' },
                },
                required: ['text', 'category', 'why'],
            },
        },
    },
    required: ['items'],
}

export function checklistPrompt(input: ChecklistAiInput): string {
    const c = input.ctx
    const who = [`${c.people} 人`, c.kids ? '帶小孩' : '', c.elders ? '帶長輩' : ''].filter(Boolean).join('、')
    const acts = [c.drive ? '自駕' : '', c.onsen ? '泡溫泉' : '', c.beach ? '海邊玩水' : '', c.flight ? '搭飛機' : ''].filter(Boolean).join('、')
    return [
        '你是細心的旅遊達人，幫這趟旅行的行前清單補上「容易忘、但這趟特別需要」的東西或待辦。',
        `目的地：${input.place}；季節：${seasonLabel(c.season)}；${c.days} 天；${who}${acts ? `；會${acts}` : ''}`,
        input.stops.length ? `行程裡的地方：${input.stops.slice(0, 40).join('、')}` : '',
        input.existing.length ? `清單已經有（不要重複、不要換個說法再寫一次）：${input.existing.slice(0, 120).join('、')}` : '',
        '要具體、跟這趟行程有關（例如某個景點要預約、要現金、要防滑鞋、要穿著規定），不要寫護照、充電器這類通用的東西。',
        '給 5 到 10 項，每項選一個分類。台灣繁體中文。',
    ].filter(Boolean).join('\n')
}

export function normalizeAiItems(raw: any, existing: string[]): TemplateItem[] {
    const seen = new Set(existing.map(norm))
    const cats = new Set<string>(CATEGORY_ORDER)
    const out: TemplateItem[] = []
    for (const it of Array.isArray(raw?.items) ? raw.items : []) {
        const text = String(it?.text ?? '').trim().slice(0, 40)
        if (!text || seen.has(norm(text))) continue
        seen.add(norm(text))
        const category = cats.has(it?.category) ? it.category : '行前準備'
        out.push({ text, category, why: String(it?.why ?? '').trim().slice(0, 30) || undefined })
        if (out.length >= 10) break
    }
    return out
}

export async function suggestChecklist(input: ChecklistAiInput, ctx: { config: AiCallConfig | null; signal?: AbortSignal }): Promise<TemplateItem[]> {
    const config = ctx.config ? { ...ctx.config, enableGoogleSearch: false } : ctx.config
    const raw = await generateJson<any>({ config, prompt: checklistPrompt(input), schema: SCHEMA, signal: ctx.signal, timeoutMs: 40_000 })
    return normalizeAiItems(raw, input.existing)
}

/** 行程裡的景點名稱（給 AI 參考） */
export const stopsOf = (days: Array<{ events?: Array<{ title: string; category?: string }> }>) =>
    [...new Set(days.flatMap(d => (d.events || []).filter(e => e.category !== 'transport' && e.category !== 'flight').map(e => e.title)))]
