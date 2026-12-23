/** 從 Google 地圖等轉乘 App 的截圖讀出交通段 */
import { Type, generateJsonFromImage, type AiCallConfig, type AiImage, type Schema } from './geminiClient'
import type { AiTransportSegment } from '../utils/eventForm'

const TYPES = ['walk', 'public', 'express', 'ferry', 'taxi', 'drive', 'flight'] as const

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        isRoute: { type: Type.BOOLEAN, description: '圖上有沒有看得到的交通路線' },
        segments: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    type: { type: Type.STRING, enum: [...TYPES] },
                    duration: { type: Type.INTEGER, description: '這一段幾分鐘' },
                    cost: { type: Type.NUMBER, description: '這一段的票價，圖上沒寫就 0' },
                    line: { type: Type.STRING, description: '路線名稱，照圖上的字' },
                    trainNumber: { type: Type.STRING, description: '特急、新幹線的班次名稱' },
                    company: { type: Type.STRING, description: '營運公司，圖上有寫才填' },
                    direction: { type: Type.STRING, description: '開往方向' },
                    platform: { type: Type.STRING, description: '上車月台' },
                    note: { type: Type.STRING, description: '上車站 → 下車站，幾站' },
                    dep: { type: Type.STRING, description: '出發 HH:MM（24 小時制）' },
                    arr: { type: Type.STRING, description: '抵達 HH:MM（24 小時制）' },
                },
                required: ['type'],
            },
        },
    },
    required: ['isRoute', 'segments'],
}

/** 「9:05」→「09:05」；不是時間就空字串 */
export function cleanTime(v: unknown): string {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '').trim())
    return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

const positive = (v: unknown) => (Number(v) > 0 ? Number(v) : undefined)
const text = (v: unknown) => String(v ?? '').trim().slice(0, 80)

export async function readRouteShot(image: AiImage, ctx: { config?: AiCallConfig | null; currency: string; signal?: AbortSignal }): Promise<AiTransportSegment[]> {
    const prompt = [
        '這是地圖或轉乘 App 的路線截圖。照順序讀出每一段交通，包含步行到車站和轉乘的步行。',
        '只填圖上看得到的內容，不要自己補時間、票價或路線。看不到的文字欄位填空字串，看不到的數字填 0。',
        '圖上列出好幾個方案時，只讀展開的那一個；都沒展開就讀第一個。',
        '整趟的起訖時間（例如 10:38 – 11:27）：出發填在第一段的 dep，抵達填在最後一段的 arr。走路圖示旁的小數字是那段的分鐘數，填 duration。',
        `票價的幣別是 ${ctx.currency}。只有整趟總價時，填在第一段要付錢的交通，其他段填 0。`,
        '一般電車、地鐵、公車用 public；新幹線、特急用 express。站名照圖上的字，note 用繁體中文補充。',
        '圖上沒有交通路線時，isRoute 填 false，segments 給空陣列。',
    ].join('\n')
    const r = await generateJsonFromImage<{ isRoute?: boolean; segments?: any[] }>({ config: ctx.config, prompt, image, schema: SCHEMA, signal: ctx.signal, timeoutMs: 45_000 })
    if (!r?.isRoute || !Array.isArray(r.segments)) return []
    return r.segments.filter(s => TYPES.includes(s?.type)).slice(0, 12).map(s => ({
        type: s.type,
        duration: positive(s.duration),
        cost: positive(s.cost) ?? 0,
        line: text(s.line), trainNumber: text(s.trainNumber), company: text(s.company),
        direction: text(s.direction), platform: text(s.platform), note: text(s.note),
        dep: cleanTime(s.dep), arr: cleanTime(s.arr),
    }))
}
