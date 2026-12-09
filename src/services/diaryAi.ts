/**
 * 一分鐘日記的「AI 幫我寫一句」：依今天去過的地方、按的讚雷、心情（有新照片就附第一張）給三個草稿，使用者挑一個再改。
 */
import { dataUrlToAiImage, generateJson, generateJsonFromImage, Type, type AiCallConfig, type Schema } from './geminiClient'
import { MAX_TEXT, MOODS, type Rating } from './diary'

export interface DiaryAiInput {
    place?: string
    dateStr?: string
    stops: Array<{ id?: string; time: string; title: string; notes?: string }>
    ratings: Record<string, Rating>
    mood?: string
    /** 使用者已經寫的開頭（有的話 AI 接著寫） */
    text?: string
    /** 新選的照片（data URL）；只送第一張 */
    photo?: string
}

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: { drafts: { type: Type.ARRAY, items: { type: Type.STRING }, description: '三種不同語氣的日記，每則 15 到 60 字' } },
    required: ['drafts'],
}

export function diaryPrompt(input: DiaryAiInput): string {
    const mood = MOODS.find(m => m.id === input.mood)
    const line = (s: DiaryAiInput['stops'][number]) => {
        const r = s.id ? input.ratings[s.id] : undefined
        return `- ${s.time} ${s.title}${r === 'up' ? '（喜歡）' : r === 'down' ? '（踩雷）' : ''}`
    }
    return [
        '幫旅人寫今天的「一分鐘日記」：一句到兩句話，像自己寫在手帳上的口吻，具體提到今天的一兩個地方或食物，不要流水帳、不要 hashtag、不要表情符號。',
        input.place ? `地點：${input.place}` : '',
        input.dateStr ? `日期：${input.dateStr}` : '',
        input.stops.length ? `今天去的地方：\n${input.stops.slice(0, 12).map(line).join('\n')}` : '',
        mood ? `今天心情：${mood.label}` : '',
        input.text?.trim() ? `使用者已經寫了：「${input.text.trim()}」，請保留原意、潤飾或接著寫。` : '',
        input.photo ? '附上一張今天最喜歡的照片，可以寫到照片裡的東西。' : '',
        `給三則不同語氣（溫暖、俏皮、簡短）的版本，每則不超過 60 字。台灣繁體中文。`,
    ].filter(Boolean).join('\n')
}

export function normalizeDrafts(raw: any): string[] {
    const list = Array.isArray(raw?.drafts) ? raw.drafts : []
    const seen = new Set<string>()
    return list
        .map((s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/^「(.*)」$/, '$1').slice(0, MAX_TEXT))
        .filter((s: string) => s && !seen.has(s) && seen.add(s))
        .slice(0, 3)
}

export async function suggestDiary(input: DiaryAiInput, ctx: { config: AiCallConfig | null; signal?: AbortSignal }): Promise<string[]> {
    const prompt = diaryPrompt(input)
    const config = ctx.config ? { ...ctx.config, enableGoogleSearch: false } : ctx.config
    const raw = input.photo
        ? await generateJsonFromImage<any>({ config, prompt, image: dataUrlToAiImage(input.photo), schema: SCHEMA, signal: ctx.signal, timeoutMs: 30_000 })
        : await generateJson<any>({ config, prompt, schema: SCHEMA, signal: ctx.signal, timeoutMs: 30_000 })
    return normalizeDrafts(raw)
}
