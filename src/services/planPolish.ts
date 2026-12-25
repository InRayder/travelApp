/**
 * 五步規劃最後一步「請 AI 補細節」：餐廳候選、參觀重點、提醒，選幾種都只用 1 次 AI。
 * 只補空著的欄位，不改時間、順序和站；每一條都先給使用者看，勾了才放進行程。
 */
import { historyPrompt } from '../utils/experience'
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'

export type PolishScope = 'food' | 'points' | 'tips'
export const POLISH_SCOPES: { id: PolishScope; label: string }[] = [
    { id: 'food', label: '餐廳' }, { id: 'points', label: '參觀重點' }, { id: 'tips', label: '提醒' },
]
export interface PolishMeal { id: string; day: string; meal: string; time: string; near: string }
export interface PolishStop { id: string; day: string; name: string; time: string }
export interface FoodOption { name: string; local: string; why: string }
export interface PolishResult {
    food: { id: string; options: FoodOption[] }[]
    points: { id: string; text: string }[]
    tips: { id: string; text: string }[]
}

const text = (description: string) => ({ type: Type.STRING, description })
const notes = (description: string): Schema => ({
    type: Type.ARRAY,
    items: { type: Type.OBJECT, properties: { id: text('站的代號，照抄'), text: text(description) }, required: ['id', 'text'] },
})
export function polishSchema(scopes: PolishScope[]): Schema {
    const all: Record<PolishScope, Schema> = {
        food: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    id: text('這一餐的代號，照抄'),
                    options: {
                        type: Type.ARRAY,
                        items: { type: Type.OBJECT, properties: { name: text('店名（中文，可附原文）'), local: text('當地原文店名，含分店名'), why: text('招牌或特色，20 字以內') }, required: ['name', 'local', 'why'] },
                    },
                },
                required: ['id', 'options'],
            },
        },
        points: notes('這站一定要看或做的一件事，30 字以內'),
        tips: notes('公休、預約、要帶什麼這類實用提醒，30 字以內'),
    }
    return { type: Type.OBJECT, properties: Object.fromEntries(scopes.map(k => [k, all[k]])), required: scopes }
}

export interface PolishInput { place: string; meals: PolishMeal[]; stops: PolishStop[]; scopes: PolishScope[]; history?: string }

export function polishPrompt(o: PolishInput): string {
    const has = (k: PolishScope) => o.scopes.includes(k)
    return [
        `使用者自己排好了去${o.place}的行程，請幫忙補細節。時間、順序、去哪裡都已經決定，不要改，也不要建議換。`,
        '',
        '[行程]',
        ...o.stops.map(s => `${s.id}｜${s.day} ${s.time} ${s.name}`),
        ...(has('food') ? ['', '[要找餐廳的時段]', ...o.meals.map(m => `${m.id}｜${m.day} ${m.time} ${m.meal}，在「${m.near}」附近`)] : []),
        '',
        '規則：',
        has('food') ? '- food：每個時段找 3 家走路 10 分鐘內、真的存在的店，風格不要重複；想不到就少給，不要編。' : '',
        has('points') ? '- points：每站寫一句具體的重點，不要「值得一遊」這種空話。' : '',
        has('tips') ? '- tips：只寫真的需要注意的站，沒有就不要列；不確定的公休日寫「出發前再確認」。' : '',
        '- 用台灣繁體中文，口語、短句。',
        ...(o.history ? ['', historyPrompt(o.history)] : []),
    ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n')
}

const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

/** 只留代號對得上的，同一個代號只留第一筆 */
export function normalizePolish(raw: any, o: PolishInput): PolishResult {
    const meals = new Set(o.meals.map(m => m.id)), stops = new Set(o.stops.map(s => s.id))
    const pick = (list: unknown, ids: Set<string>) => {
        const seen = new Set<string>()
        return (Array.isArray(list) ? list : []).filter(x => {
            const id = String(x?.id ?? '')
            if (!ids.has(id) || seen.has(id)) return false
            seen.add(id)
            return true
        })
    }
    const lines = (k: 'points' | 'tips') => (o.scopes.includes(k) ? pick(raw?.[k], stops).map(x => ({ id: String(x.id), text: str(x.text, 80) })).filter(x => x.text) : [])
    return {
        food: !o.scopes.includes('food') ? [] : pick(raw?.food, meals).map(x => ({
            id: String(x.id),
            options: (Array.isArray(x.options) ? x.options : []).map((f: any) => ({ name: str(f?.name, 60), local: str(f?.local, 60), why: str(f?.why, 40) })).filter((f: FoodOption) => f.name).slice(0, 3),
        })).filter(x => x.options.length),
        points: lines('points'),
        tips: lines('tips'),
    }
}

export async function polishPlan(o: PolishInput, ctx: { config?: AiCallConfig | null; signal?: AbortSignal }): Promise<PolishResult> {
    const raw = await generateJson<any>({ config: ctx.config, prompt: polishPrompt(o), schema: polishSchema(o.scopes), useSearch: false, signal: ctx.signal, timeoutMs: 90_000 })
    const out = normalizePolish(raw, o)
    if (!out.food.length && !out.points.length && !out.tips.length) throw new Error('AI 這次沒有補到東西，請再試一次')
    return out
}
