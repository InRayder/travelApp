/**
 * 編輯行程時使用的 AI 功能：產生景點導覽、推薦交通方式。
 * 透過 geminiClient 統一呼叫層送出結構化 JSON 請求，畫面狀態由元件處理。
 * 錯誤一律以 AiError 拋出（message 可直接顯示給使用者）。
 */
import type { Guide, Settings } from '../stores/types'
import type { AiTransportSuggestion } from '../utils/eventForm'
import { generateJson, Type, type Schema } from './geminiClient'

type AiSettings = NonNullable<Settings['aiSettings']>

/** AI 產生、待使用者確認的導覽資料（不含 id，儲存時才決定） */
export type GeneratedGuide = Omit<Guide, 'id'>

const userPreference = (settings: AiSettings) =>
    settings.customPrompt ? `\nUser preferences: ${settings.customPrompt}` : ''

export const guideSchema: Schema = {
    type: Type.OBJECT,
    properties: {
        desc: { type: Type.STRING, description: 'Detailed description (approx 100 words) in Traditional Chinese' },
        tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: '3-5 short tags in Traditional Chinese' },
        highlights: { type: Type.ARRAY, items: { type: Type.STRING }, description: '3-5 bullet points in Traditional Chinese' },
        tips: { type: Type.STRING, description: 'Practical tips for visiting, in Traditional Chinese' },
        link: { type: Type.STRING, description: 'Official website or relevant URL, empty string if unknown' },
        color: { type: Type.STRING, description: "Tailwind CSS gradient class, e.g. 'from-pink-500 to-red-600'" },
        icon: { type: Type.STRING, description: "FontAwesome class, e.g. 'fa-solid fa-torii-gate'" },
    },
    required: ['desc', 'tags', 'highlights', 'tips', 'color', 'icon'],
}

export const transportSchema: Schema = {
    type: Type.OBJECT,
    properties: {
        segments: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    type: { type: Type.STRING, enum: ['walk', 'public', 'express', 'ferry', 'taxi', 'drive', 'flight'] },
                    duration: { type: Type.INTEGER, description: 'minutes' },
                    cost: { type: Type.INTEGER, description: 'fare in the local currency' },
                    line: { type: Type.STRING, description: 'Line name (if public)' },
                    trainNumber: { type: Type.STRING, description: 'Train name (if express)' },
                    company: { type: Type.STRING, description: 'Company name (if applicable)' },
                    direction: { type: Type.STRING, description: 'Direction, e.g. Towards Shinjuku' },
                    note: { type: Type.STRING, description: 'Boarding/alighting info or other details' },
                    dep: { type: Type.STRING, description: 'HH:MM' },
                    arr: { type: Type.STRING, description: 'HH:MM' },
                },
                required: ['type', 'duration', 'cost'],
            },
        },
        reasoning: { type: Type.STRING, description: 'Brief explanation of why this is the best option, in Traditional Chinese' },
    },
    required: ['segments', 'reasoning'],
}

/** 依行程標題與地點產生景點導覽；AI 沒回傳內容時回傳 null */
export async function generateEventGuide(settings: AiSettings, title: string, location?: string, place?: string): Promise<GeneratedGuide | null> {
    const prompt = `
      Generate a travel guide for "${title}" ${location ? `located at "${location}"` : ''}${place ? ` (trip destination: ${place})` : ''}.${userPreference(settings)}
      All text fields must be written in Traditional Chinese.
    `
    const data = await generateJson<any>({ config: settings, prompt, schema: guideSchema, feature: 'event-guide' })
    if (!data) return null

    return {
        color: data.color || 'from-blue-500 to-cyan-500',
        icon: data.icon || 'fa-solid fa-map-pin',
        desc: data.desc,
        tags: data.tags || [],
        highlights: data.highlights || [],
        tips: data.tips || '',
        original_url: data.link || '',
        thumbnail_url: undefined,
        media_type: 'web',
        location: { name: location || '' },
        user_notes: '',
        status: 'want_to_go'
    }
}

export interface TransportRequest {
    fromLocation: string
    fromTime: string
    toLocation: string
    toTime: string
    /** 目的地，例如 "Fukuoka, Japan"；沒給時視為日本 */
    place?: string
}

/** 推薦兩地之間的交通方式（可能包含多段轉乘）；AI 沒回傳內容時回傳 null */
export async function suggestEventTransport(settings: AiSettings, req: TransportRequest): Promise<AiTransportSuggestion | null> {
    const prompt = `
      Suggest the best transport method from "${req.fromLocation}" (${req.fromTime}) to "${req.toLocation}" (${req.toTime}) in ${req.place || 'Japan'}.${userPreference(settings)}
      If transfers are needed, provide multiple segments.
    `
    const data = await generateJson<AiTransportSuggestion>({ config: settings, prompt, schema: transportSchema, feature: 'event-transport' })
    return data || null
}
