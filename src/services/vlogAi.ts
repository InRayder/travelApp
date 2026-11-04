/**
 * Vlog AI 生成
 * - 每天分開呼叫（結果可以逐天顯示，也避免輸出太長被截斷）
 * - 使用 Structured Output（JSON schema），回傳後再驗證並補預設值
 * - 失敗重試一次；某一天還是失敗就改用模板並標 ⚠️
 * - 規則整理自 6 本攝影 / 剪輯書籍（見 data/vlog/guide.ts）
 */
import { GoogleGenAI, Type } from '@google/genai'
import type { VlogArc, VlogChapter, VlogGear, VlogLength, VlogRatio, VlogScene, VlogShot, VlogStyle } from '../stores/trip'
import { enumKeys, MOVES, VLOG_GEAR, VLOG_LENGTHS, VLOG_STYLES } from '../data/vlog/meta'
import { FEELS, WHO } from '../data/vlog/feelings'
import { arcFor, assembleChapters, buildTemplateScene, lightFor, resolveDevice, type BuildContext, type SceneSource } from './vlogBuilder'
import { lightHint } from '../utils/sunTimes'
import { buildAiTools, getAiErrorMessage, resolveAiModel } from './aiModels'

export interface AiConfig {
    apiKey: string
    model?: string
    enableGoogleSearch?: boolean
    customPrompt?: string
}

export interface GenerateOptions extends BuildContext {
    style: VlogStyle
    ratio: VlogRatio
    length: VlogLength
    gearModel: Partial<Record<VlogGear, string>>
    destination: string
    customPrompt?: string
}

export interface DayResult { dayIndex: number; ok: boolean; error?: string }

const TIMEOUT_MS = 60000

const shotSchema = {
    type: Type.OBJECT,
    properties: {
        type: { type: Type.STRING, enum: enumKeys.types },
        size: { type: Type.STRING, enum: enumKeys.sizes },
        angle: { type: Type.STRING, enum: enumKeys.angles },
        device: { type: Type.STRING, enum: enumKeys.gear },
        lens: { type: Type.STRING },
        move: { type: Type.STRING, enum: enumKeys.moves },
        motive: { type: Type.STRING, enum: enumKeys.motives },
        sec: { type: Type.NUMBER },
        priority: { type: Type.INTEGER },
        desc: { type: Type.STRING },
        alt: { type: Type.STRING },
        fg: { type: Type.STRING }, mg: { type: Type.STRING }, bg: { type: Type.STRING },
        geom: { type: Type.STRING },
        why: { type: Type.STRING },
        moment: { type: Type.STRING },
    },
    required: ['type', 'size', 'angle', 'device', 'move', 'motive', 'sec', 'priority', 'desc', 'fg', 'mg', 'bg', 'geom', 'why'],
}

const daySchema = {
    type: Type.OBJECT,
    properties: {
        scenes: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    sourceId: { type: Type.STRING },
                    chapterTitle: { type: Type.STRING },
                    tell: { type: Type.STRING },
                    reveal: { type: Type.STRING },
                    shots: { type: Type.ARRAY, items: shotSchema },
                },
                required: ['sourceId', 'chapterTitle', 'shots'],
            },
        },
    },
    required: ['scenes'],
}

function systemPrompt(o: GenerateOptions) {
    const feel = o.feel ? FEELS[o.feel] : null
    const gearText = o.gear.map(g => `${g}（${VLOG_GEAR[g].name}${o.gearModel[g] ? `：${o.gearModel[g]}` : ''}）`).join('、')
    const st = VLOG_STYLES[o.style]
    const len = VLOG_LENGTHS[o.length]
    return `你是專業的旅行 Vlog 導演，要幫「攝影新手」規劃分鏡。所有文字使用繁體中文，用白話、具體、可以照做的說法，不要用術語。

【這支影片】
- 主感覺：${feel ? `${feel.say}（${feel.think}）` : '依景點自由發揮'}
- 主角：${o.who ? WHO[o.who].name + '（' + WHO[o.who].tip + '）' : '未指定'}
- 風格：${st.name}（${st.pace}）；比例 ${o.ratio}；成片長度 ${len.label}
- 使用者擁有的器材：${gearText}

【必須遵守的規則】
1. 每個場景拍「一組」：至少一顆遠景（ELS 或 LS）、一顆近景（CU 或 ECU）、一段 10 秒環境音（type=SOUND, size="-", angle="-", sec=5）。美食場景一定要有聲音和第一口反應。
2. 每顆鏡頭都要有運鏡動機 motive；沒有理由就用 static。揭示 → dolly/tilt；立體 → orbit；同行感 → pov/dolly；轉場 whip 必須成對出現在相鄰場景。
3. device 只能用使用者擁有的器材：${o.gear.join(', ')}。lens 寫實際倍率（0.5x、1x、2x、微距、360 取景）。另外提供 alt：沒有該器材時用手機的替代拍法。
4. fg/mg/bg 分別寫前景、中景（主體）、後景放什麼；geom 用一句話說明線條或主體位置帶來的感覺（例：地平線放在下 1/3 → 天空開闊）。
5. moment：如果這顆需要等待（光線、路人、真實反應），寫出要等什麼再按錄影；不需要就留空字串。
6. why：一句話告訴新手為什麼這樣拍。desc：一句話說清楚拍什麼、怎麼拍。
7. 鏡頭比例參考：${feel ? `遠景 ${feel.mix.wide}%、中景 ${feel.mix.mid}%、近景 ${feel.mix.close}%、聲音 ${feel.mix.sound}%` : '遠中近平均'}；每顆約 ${feel ? feel.sec : 3} 秒（聲音固定 5 秒）。
8. 標記為「★ 最期待」的場景是高潮：多 1–2 顆鏡頭，並包含一顆適合當開場預告的畫面（priority 3）。
9. priority：3 = 必拍、2 = 建議、1 = 有空再拍（剪輯時可以捨棄）。整趟素材總秒數約為成片長度的 1.5–2 倍。
10. chapterTitle：給這個場景所在的章節一個有感覺的短標題（例：「Ch.2 清晨的竹林」），同一天相鄰、感覺相近的場景可以共用標題。
11. 拍人鏡頭依主角調整；主角是「風景」時不要安排露臉的鏡頭。
${o.customPrompt ? `\n【使用者的額外要求】\n${o.customPrompt}` : ''}`
}

function dayPrompt(sources: SceneSource[], o: GenerateOptions, notes?: string) {
    const list = sources.map(s => {
        const light = lightHint(s.time, lightFor(s, o))
        const mood = o.moods?.[s.id]
        return `- sourceId=${s.id}｜${s.time || '時間未定'}｜${s.title}｜類別 ${s.category}｜這段的感覺：${mood ?? '自由發揮'}${s.id === o.peakId ? '｜★ 最期待' : ''}｜光線：${light.text}`
    }).join('\n')
    return `目的地：${o.destination}\nDay ${sources[0].dayIndex + 1} 要拍的場景（請每個 sourceId 都回傳一個場景，順序不變）：\n${list}${notes ? `\n\n景點特色參考：\n${notes}` : ''}`
}

const oneOf = <T extends string>(v: unknown, list: readonly T[], fb: T): T => (list.includes(v as T) ? (v as T) : fb)
const str = (v: unknown, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb)

export function sanitizeShot(raw: any, gear: VlogGear[]): VlogShot {
    const type = oneOf(raw?.type, enumKeys.types, 'MED')
    const isSound = type === 'SOUND'
    const device = resolveDevice(oneOf(raw?.device, enumKeys.gear, 'phone'), gear)
    return {
        id: crypto.randomUUID(),
        type,
        size: isSound ? '-' : oneOf(raw?.size, enumKeys.sizes.filter(s => s !== '-'), 'MS'),
        angle: isSound ? '-' : oneOf(raw?.angle, enumKeys.angles.filter(s => s !== '-'), 'eye'),
        device,
        lens: str(raw?.lens, isSound ? '—' : '1x'),
        move: oneOf(raw?.move, enumKeys.moves, 'static'),
        motive: oneOf(raw?.motive, enumKeys.motives, isSound ? 'sound' : 'calm'),
        sec: isSound ? 5 : Math.min(15, Math.max(0.5, Number(raw?.sec) || 3)),
        priority: ([1, 2, 3].includes(Number(raw?.priority)) ? Number(raw.priority) : 2) as 1 | 2 | 3,
        desc: str(raw?.desc, '依現場自由發揮'),
        alt: str(raw?.alt) || undefined,
        layers: { fg: str(raw?.fg, '—'), mg: str(raw?.mg, '—'), bg: str(raw?.bg, '—') },
        geom: str(raw?.geom, '—'),
        why: str(raw?.why, ''),
        moment: str(raw?.moment) || undefined,
        status: 'todo',
        keep: true,
    }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('AI 回應逾時，請稍後再試')), ms)
        p.then(v => { clearTimeout(t); resolve(v) }, e => { clearTimeout(t); reject(e) })
    })
}

function isQuotaError(e: unknown) {
    const m = e instanceof Error ? e.message : String(e)
    return /429|RESOURCE_EXHAUSTED/.test(m)
}

async function callJson(ai: GoogleGenAI, cfg: AiConfig, system: string, contents: string): Promise<any> {
    const res = await withTimeout(ai.models.generateContent({
        model: resolveAiModel(cfg.model),
        contents,
        config: { systemInstruction: system, responseMimeType: 'application/json', responseSchema: daySchema },
    }), TIMEOUT_MS)
    const text = res.text || ''
    try {
        return JSON.parse(text)
    } catch {
        const m = text.match(/\{[\s\S]*\}/)
        if (!m) throw new Error('無法解析 AI 回應')
        return JSON.parse(m[0])
    }
}

/** Google 搜尋與 JSON schema 無法同時使用，所以開啟搜尋時先查景點特色（失敗不影響主流程） */
async function fetchSpotNotes(ai: GoogleGenAI, cfg: AiConfig, sources: SceneSource[], destination: string): Promise<string | undefined> {
    if (!buildAiTools(cfg.enableGoogleSearch).length) return undefined
    try {
        const res = await withTimeout(ai.models.generateContent({
            model: resolveAiModel(cfg.model),
            contents: `目的地：${destination}。請用繁體中文，每個地點一行、30 字以內，寫出最值得拍的畫面或特色：\n${sources.map(s => `- ${s.title}`).join('\n')}`,
            config: { tools: buildAiTools(true) },
        }), TIMEOUT_MS)
        return res.text || undefined
    } catch {
        return undefined
    }
}

function scenesFromAi(json: any, sources: SceneSource[], o: GenerateOptions) {
    const bySource = new Map<string, any>((json?.scenes || []).map((s: any) => [String(s.sourceId), s]))
    return sources.map((src, i) => {
        const raw = bySource.get(src.id)
        if (!raw || !Array.isArray(raw.shots) || !raw.shots.length) return null
        const base = buildTemplateScene(src, o)
        const scene: VlogScene = {
            ...base,
            ask: { feel: base.mood, tell: str(raw.tell, base.ask!.tell), reveal: str(raw.reveal, base.ask!.reveal) },
            shots: raw.shots.map((r: any) => sanitizeShot(r, o.gear)),
        }
        return { scene, chapterTitle: str(raw.chapterTitle), i }
    })
}

/**
 * 產生整個故事板：每天一次 AI 呼叫，onDay 會在每天完成時回報（可以逐天顯示進度）
 */
export async function generateBoard(cfg: AiConfig, sources: SceneSource[], o: GenerateOptions, onDay?: (r: DayResult) => void): Promise<{ chapters: VlogChapter[]; results: DayResult[] }> {
    const ai = new GoogleGenAI({ apiKey: cfg.apiKey })
    const system = systemPrompt({ ...o, customPrompt: cfg.customPrompt })
    const days = [...new Set(sources.map(s => s.dayIndex))].sort((a, b) => a - b)
    const items: { scene: VlogScene; arc: VlogArc; chapterTitle?: string }[] = []
    const results: DayResult[] = []
    let quotaHit = false

    for (const day of days) {
        const daySources = sources.filter(s => s.dayIndex === day)
        let json: any = null
        let error: string | undefined
        if (!quotaHit) {
            const notes = await fetchSpotNotes(ai, cfg, daySources, o.destination)
            for (let attempt = 0; attempt < 2 && !json; attempt++) {
                try {
                    json = await callJson(ai, cfg, system, dayPrompt(daySources, o, notes))
                } catch (e) {
                    error = getAiErrorMessage(e)
                    if (isQuotaError(e)) { quotaHit = true; break }
                }
            }
        } else {
            error = '已超過 AI 使用配額，這一天改用模板'
        }
        const aiScenes = json ? scenesFromAi(json, daySources, o) : []
        daySources.forEach((src, k) => {
            const idx = sources.indexOf(src)
            const hit = aiScenes[k]
            const scene = hit?.scene ?? { ...buildTemplateScene(src, o), fallback: true }
            items.push({ scene, arc: arcFor(src, idx, sources.length, o.peakId), chapterTitle: hit?.chapterTitle || undefined })
        })
        const ok = !!json && aiScenes.every(Boolean)
        const r = { dayIndex: day, ok, error: ok ? undefined : error || 'AI 回傳的內容不完整，部分場景改用模板' }
        results.push(r)
        onDay?.(r)
    }
    return { chapters: assembleChapters(items), results }
}

export type RegenHint = 'simpler' | 'creative' | 'gear' | 'shorter' | ''
const HINT_TEXT: Record<RegenHint, string> = {
    simpler: '請改成更簡單、新手一次就能拍好的拍法。',
    creative: '請換成更有創意、更有電影感的拍法。',
    gear: '請改用使用者擁有的其他器材來拍。',
    shorter: '請減少鏡頭數量，只留最重要的。',
    '': '請換一組不同的拍法。',
}

/** 重新設計一個場景：已拍或手動改過的鏡頭會保留，只替換其他鏡頭 */
export async function regenerateScene(cfg: AiConfig, scene: VlogScene, src: SceneSource, o: GenerateOptions, hint: RegenHint): Promise<VlogShot[]> {
    const ai = new GoogleGenAI({ apiKey: cfg.apiKey })
    const locked = scene.shots.filter(s => s.status !== 'todo' || s.edited)
    const keepText = locked.length ? `\n\n以下鏡頭已經拍好或使用者改過，請保留、不要重複：\n${locked.map(s => `- ${s.desc}（${MOVES[s.move].name}）`).join('\n')}` : ''
    let json: any = null
    let lastErr: unknown
    for (let attempt = 0; attempt < 2 && !json; attempt++) {
        try {
            json = await callJson(ai, cfg, systemPrompt({ ...o, customPrompt: cfg.customPrompt }), `${dayPrompt([src], o)}\n\n${HINT_TEXT[hint]}${keepText}`)
        } catch (e) {
            lastErr = e
            if (isQuotaError(e)) break
        }
    }
    if (!json) throw new Error(getAiErrorMessage(lastErr))
    const raw = (json.scenes || [])[0]
    if (!raw?.shots?.length) throw new Error('AI 回傳的內容不完整，請再試一次')
    const fresh = raw.shots.map((r: any) => sanitizeShot(r, o.gear))
    return [...locked, ...fresh]
}
