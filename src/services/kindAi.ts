/** 名稱看不出類型的站，請 AI 一次分好（一趟 1 次） */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Event } from '../stores/types'
import type { PlaceKind } from '../data/placeKinds'
import { isPlaceKind, KIND_ENUM, KIND_HINT } from '../utils/placeKind'

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        items: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    no: { type: Type.INTEGER, description: '地點編號' },
                    kind: { type: Type.STRING, enum: [...KIND_ENUM, 'none'], description: '都不是就填 none' },
                },
                required: ['no', 'kind'],
            },
        },
    },
    required: ['items'],
}

type Stop = Pick<Event, 'title' | 'location'>

export const kindPrompt = (place: string, stops: Stop[]) => [
    `這些是去 ${place} 旅行的地點，請判斷每一個是哪種地方。`,
    KIND_HINT.replace('就留空', '就填 none'),
    '只看地點本身，不要看附近有什麼；不確定也填 none，不要硬選。',
    '',
    ...stops.map((s, i) => `${i}. ${s.title}${s.location && s.location !== s.title ? `（${s.location}）` : ''}`),
].join('\n')

/** 回傳和 stops 一樣長的陣列；AI 說不出來的是 null */
export function normalizeKinds(raw: any, count: number): (PlaceKind | null)[] {
    const out: (PlaceKind | null)[] = Array(count).fill(null)
    for (const it of Array.isArray(raw?.items) ? raw.items : []) {
        if (Number.isInteger(it?.no) && it.no >= 0 && it.no < count && isPlaceKind(it.kind)) out[it.no] = it.kind
    }
    return out
}

export async function classifyStops(place: string, stops: Stop[], ctx: { config?: AiCallConfig | null; signal?: AbortSignal }): Promise<(PlaceKind | null)[]> {
    const config = ctx.config ? { ...ctx.config, enableGoogleSearch: false } : ctx.config
    const raw = await generateJson<unknown>({ config, prompt: kindPrompt(place, stops), schema: SCHEMA, feature: 'place-kind', signal: ctx.signal, timeoutMs: 45_000 })
    return normalizeKinds(raw, stops.length)
}
