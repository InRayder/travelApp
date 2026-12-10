/**
 * 旅程回顧的 AI 文字：整趟標題、小結、每天一句、每位旅伴一個獎項。
 *
 * 只送文字（每站名稱、讚雷、心情、日記一句話、花費摘要），不送照片：省次數，照片也不外流。
 * 結果存在 trips/{tripId}/recap/main（services/recapText.ts），所有旅伴共用，不會每個人各用一次。
 */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Recap } from '../utils/recap'
import { MOODS } from './diary'

export interface RecapAward {
    name: string
    award: string
    reason: string
}

export interface RecapText {
    title: string
    summary: string
    /** 每天一句，依天數順序 */
    days: string[]
    awards: RecapAward[]
    updatedAt: string
    updatedBy: string
    /** 有人手動改過 */
    edited: boolean
}

/** 長度上限（firestore.rules 的 recapOk 也照這個寫，要一起改） */
export const RECAP_LIMITS = {
    title: 30,
    summary: 300,
    day: 60,
    days: 60,
    award: 20,
    reason: 60,
    awards: 12,
} as const

export interface RecapAiInput {
    recap: Recap
    /** 旅伴名字（獎項只能頒給這些人） */
    travelers: string[]
    place?: string
    /** 金額格式（例如 ¥12,000） */
    money: (n: number) => string
}

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: '整趟的標題，20 字內' },
        summary: { type: Type.STRING, description: '整趟小結，150 字內' },
        days: { type: Type.ARRAY, items: { type: Type.STRING }, description: '每天一句，依天數順序，每句 30 字內' },
        awards: {
            type: Type.ARRAY,
            description: '每位旅伴一個獎項',
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING, description: '旅伴名字，一定要是清單裡的名字' },
                    award: { type: Type.STRING, description: '獎項名稱，12 字內，例如「最會找拉麵的人」' },
                    reason: { type: Type.STRING, description: '為什麼，40 字內，要提到具體的地方或事情' },
                },
                required: ['name', 'award', 'reason'],
            },
        },
    },
    required: ['title', 'summary', 'days', 'awards'],
}

const moodLabel = (id: string) => MOODS.find(m => m.id === id)?.label || ''
const VISIT = new Set(['fun', 'food', 'shop'])

export function recapPrompt(input: RecapAiInput): string {
    const { recap, travelers } = input
    const ratingOf = new Map<string, string>()
    ;[...recap.favorites, ...recap.letdowns].forEach(s => {
        const parts = [s.up ? `${s.upBy.join('、')}喜歡` : '', s.down ? `${s.downBy.join('、')}踩雷` : ''].filter(Boolean)
        ratingOf.set(s.id, parts.join('，'))
    })
    const dayLines = recap.days.map(d => {
        const stops = d.stops.filter(s => VISIT.has(s.category)).slice(0, 10)
            .map(s => ratingOf.get(s.id) ? `${s.title}（${ratingOf.get(s.id)}）` : s.title)
        const lines = [`Day ${d.index + 1}（${d.dateStr}）：${stops.join('、') || '移動、自由活動'}`]
        if (d.highlight) lines.push(`  亮點：${d.highlight.title}`)
        d.entries.forEach(e => {
            const mood = moodLabel(e.mood)
            lines.push(`  ${e.name}${mood ? `（${mood}）` : ''}${e.text ? `：「${e.text}」` : ''}`)
        })
        return lines.join('\n')
    })
    const s = recap.spend
    const spend = s.count
        ? [
            `整趟花費 ${input.money(s.total)}${travelers.length > 1 ? `，每人約 ${input.money(s.perPerson)}` : ''}`,
            s.byCategory.length ? `花最多：${s.byCategory.slice(0, 3).map(c => `${c.name} ${c.pct}%`).join('、')}` : '',
            s.biggest ? `最貴的一筆：${s.biggest.title} ${input.money(s.biggest.amount)}` : '',
            s.budgetTotal ? (s.total <= s.budgetTotal ? '有守住預算' : '超出預算') : '',
        ].filter(Boolean).join('；')
        : ''
    return [
        '幫一趟剛結束的旅行寫回顧文字，像旅伴之間會傳的回憶，溫暖、帶點幽默，具體提到地方和食物，不要流水帳、不要 hashtag、不要表情符號。只能用下面提供的內容，不要編造沒去的地方或沒發生的事。',
        `行程：${recap.title || '這趟旅行'}${input.place ? `（${input.place}）` : ''}，${recap.stats.days} 天`,
        travelers.length ? `旅伴：${travelers.join('、')}` : '',
        `每天：\n${dayLines.join('\n')}`,
        spend ? `花費：${spend}` : '',
        '請給：',
        '1. title：整趟的標題，20 字內，不要跟行程名稱一樣。',
        '2. summary：整趟小結，150 字內。',
        `3. days：每天一句，剛好 ${recap.days.length} 句，依天數順序，每句 30 字內。`,
        travelers.length
            ? `4. awards：每位旅伴一個獎項（${travelers.join('、')}），name 要用一樣的名字；獎項要從他們的日記或讚雷看得出來，沒有線索就從行程裡挑一件事。`
            : '4. awards：給空陣列。',
        '台灣繁體中文。',
    ].filter(Boolean).join('\n')
}

const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().replace(/^「(.*)」$/, '$1').slice(0, max)

/** 整理 AI 回答：限制長度、每天剛好一句、獎項只頒給旅伴（一人一個） */
export function normalizeRecapText(raw: any, dayCount: number, travelers: string[]): Omit<RecapText, 'updatedAt' | 'updatedBy' | 'edited'> {
    const days = Array.isArray(raw?.days) ? raw.days : []
    const names = new Set(travelers)
    const seen = new Set<string>()
    const awards: RecapAward[] = []
    for (const a of Array.isArray(raw?.awards) ? raw.awards : []) {
        const name = clean(a?.name, 40)
        if (!name || seen.has(name) || (names.size && !names.has(name))) continue
        const award = clean(a?.award, RECAP_LIMITS.award)
        if (!award) continue
        seen.add(name)
        awards.push({ name, award, reason: clean(a?.reason, RECAP_LIMITS.reason) })
    }
    return {
        title: clean(raw?.title, RECAP_LIMITS.title),
        summary: clean(raw?.summary, RECAP_LIMITS.summary),
        days: Array.from({ length: Math.min(dayCount, RECAP_LIMITS.days) }, (_, i) => clean(days[i], RECAP_LIMITS.day)),
        awards: awards.slice(0, RECAP_LIMITS.awards),
    }
}

/** 用 1 次 AI 寫回顧文字 */
export async function writeRecapText(input: RecapAiInput, ctx: { config: AiCallConfig | null; signal?: AbortSignal }) {
    const config = ctx.config ? { ...ctx.config, enableGoogleSearch: false } : ctx.config
    const raw = await generateJson<any>({ config, prompt: recapPrompt(input), schema: SCHEMA, signal: ctx.signal, timeoutMs: 60_000 })
    const out = normalizeRecapText(raw, input.recap.days.length, input.travelers)
    if (!out.title && !out.summary) throw new Error('AI 這次沒寫出來，再按一次試試')
    return out
}
