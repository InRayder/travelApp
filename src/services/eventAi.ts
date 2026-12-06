/**
 * 編輯行程時使用的 AI 功能：產生景點導覽、推薦交通方式。
 * 只負責呼叫 Gemini 與解析回應，畫面狀態由元件處理。
 */
import { GoogleGenAI } from '@google/genai'
import type { Guide, Settings } from '../stores/types'
import type { AiTransportSuggestion } from '../utils/eventForm'
import { resolveAiModel, buildAiTools } from './aiModels'

type AiSettings = NonNullable<Settings['aiSettings']>

/** AI 產生、待使用者確認的導覽資料（不含 id，儲存時才決定） */
export type GeneratedGuide = Omit<Guide, 'id'>

const userPreference = (settings: AiSettings) =>
    settings.customPrompt ? `\nUser preferences: ${settings.customPrompt}` : ''

/** 從 AI 回應中擷取第一個 JSON 物件；找不到時回傳 null */
export function extractJsonObject<T = any>(text: string): T | null {
    const match = text.match(/\{[\s\S]*\}/)
    return match ? JSON.parse(match[0]) : null
}

async function generateJson<T>(settings: AiSettings, prompt: string): Promise<T | null> {
    const genAI = new GoogleGenAI({ apiKey: settings.apiKey })
    const result = await genAI.models.generateContent({
        model: resolveAiModel(settings.model),
        contents: prompt,
        config: { tools: buildAiTools(settings.enableGoogleSearch) }
    })
    return extractJsonObject<T>(result.text || '')
}

/** 依行程標題與地點產生景點導覽；AI 沒回傳 JSON 時回傳 null */
export async function generateEventGuide(settings: AiSettings, title: string, location?: string): Promise<GeneratedGuide | null> {
    const prompt = `
      Generate a travel guide for "${title}" ${location ? `located at "${location}"` : ''}.${userPreference(settings)}
      
      Output ONLY a JSON object with this schema:
      {
        "desc": "Detailed description (approx 100 words) in Traditional Chinese",
        "tags": ["Tag1", "Tag2", "Tag3"] (3-5 short tags in Traditional Chinese),
        "highlights": ["Highlight1", "Highlight2", "Highlight3"] (3-5 bullet points in Traditional Chinese),
        "tips": "Practical tips for visiting (in Traditional Chinese)",
        "link": "Official website or relevant URL (if available, otherwise empty string)",
        "color": "Tailwind CSS gradient class (e.g. 'from-pink-500 to-red-600')",
        "icon": "FontAwesome class (e.g. 'fa-solid fa-torii-gate')"
      }
    `
    const data = await generateJson<any>(settings, prompt)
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
}

/** 推薦兩地之間的交通方式（可能包含多段轉乘）；AI 沒回傳 JSON 時回傳 null */
export async function suggestEventTransport(settings: AiSettings, req: TransportRequest): Promise<AiTransportSuggestion | null> {
    const prompt = `
      Suggest the best transport method from "${req.fromLocation}" (${req.fromTime}) to "${req.toLocation}" (${req.toTime}) in Japan.${userPreference(settings)}
      If transfers are needed, provide multiple segments.
      
      Output ONLY a JSON object with this schema:
      {
        "segments": [
          {
            "type": "walk" | "public" | "express" | "ferry" | "taxi" | "drive" | "flight",
            "duration": number (minutes),
            "cost": number (yen),
            "line": "Line name (if public)",
            "trainNumber": "Train name (if express)",
            "company": "Company name (if applicable)",
            "direction": "Direction (e.g. Towards Shinjuku)",
            "note": "Boarding/Alighting info or other details",
            "dep": "HH:MM",
            "arr": "HH:MM"
          }
        ],
        "reasoning": "Brief explanation of why this is the best option (in Traditional Chinese)"
      }
    `
    return generateJson<AiTransportSuggestion>(settings, prompt)
}
