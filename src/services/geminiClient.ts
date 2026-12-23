/**
 * Gemini 統一呼叫層
 *
 * 所有 AI 呼叫都應經過本檔案，不要在元件或其他服務裡直接 `new GoogleGenAI()`。
 * 這裡統一處理：
 * - Client 建立與快取（同一把 API Key 共用一個 GoogleGenAI 實例）
 * - 模型解析（使用者設定 → 預設模型）與 Google 搜尋工具開關
 * - 逾時（預設 60 秒，可透過 AbortSignal 由外部取消）
 * - 結構化輸出（responseSchema），並在開啟 Google 搜尋時自動改用寬鬆 JSON 解析
 * - 錯誤：一律拋出 {@link AiError}，message 已是給使用者看的中文說明，kind 可供程式判斷
 * - 金鑰來源：有填自己的 API Key 就直接呼叫 Gemini；沒填就走 App 提供的 AI（/api/ai，需登入＋邀請碼，見 aiProxy.ts）
 */
import { GoogleGenAI, ThinkingLevel, Type, type Content, type Schema } from '@google/genai'
import { buildAiTools, getAiErrorMessage, resolveAiModel, toModelOptions, type AiModelOption } from './aiModels'
import { AiProxyError, proxyGenerate } from './aiProxy'
import { setGrounding } from './grounding'
import { groundingOf, type Grounding } from '../../shared/grounding.js'

export { Type }
export type { Schema }

/** 呼叫 AI 所需的使用者設定（可直接傳入 store.settings.aiSettings） */
export interface AiCallConfig {
    apiKey?: string
    model?: string | null
    enableGoogleSearch?: boolean
}

export interface ChatTurn {
    role: 'user' | 'model'
    text: string
}

export interface AiRequestOptions {
    /** 使用者設定（API Key、模型、搜尋開關） */
    config?: AiCallConfig | null
    /** 指定模型，覆寫使用者設定（例如即時翻譯固定用 FAST_AI_MODEL） */
    model?: string
    systemInstruction?: string
    /** 是否使用 Google 搜尋；未指定時依使用者設定 */
    useSearch?: boolean
    /** 少想一點、快一點回：資料查得到、不太需要推理的工作用（模型預設會想很久） */
    quick?: boolean
    /** 這次搜尋的來源與搜尋建議要記在哪個功能名下，畫面用 <SearchSuggestions :feature> 顯示（用到搜尋就一定要給） */
    feature?: string
    /** 逾時毫秒數，預設 {@link DEFAULT_TIMEOUT_MS} */
    timeoutMs?: number
    /** 外部取消用（例如關閉視窗時中止請求） */
    signal?: AbortSignal
}

export const DEFAULT_TIMEOUT_MS = 60_000

export type AiErrorKind =
    | 'no_key'
    | 'timeout'
    | 'aborted'
    | 'quota'
    | 'auth'
    | 'not_found'
    | 'bad_request'
    | 'empty'
    | 'parse'
    /** 輸出到上限被截斷（finishReason=MAX_TOKENS） */
    | 'truncated'
    | 'unknown'

/** 統一的 AI 錯誤：message 可直接顯示給使用者 */
export class AiError extends Error {
    readonly kind: AiErrorKind
    readonly cause?: unknown

    constructor(kind: AiErrorKind, message: string, cause?: unknown) {
        super(message)
        this.name = 'AiError'
        this.kind = kind
        this.cause = cause
    }
}

/** 把任何錯誤轉成 AiError（已經是 AiError 就原樣回傳） */
export function toAiError(error: unknown): AiError {
    if (error instanceof AiError) return error
    if (error instanceof AiProxyError) {
        const kind: AiErrorKind =
            error.status === 401 || error.code === 'no_access' || error.code === 'revoked' ? 'no_key'
            : error.status === 429 ? 'quota'
            : error.status === 504 ? 'timeout'
            : error.status === 400 ? 'bad_request'
            : 'unknown'
        return new AiError(kind, error.message, error)
    }
    const raw = error instanceof Error ? error.message : String(error)
    if (error instanceof Error && error.name === 'AbortError') {
        return new AiError('aborted', '已取消 AI 請求', error)
    }
    let kind: AiErrorKind = 'unknown'
    if (/429|RESOURCE_EXHAUSTED|spend cap|spending cap/i.test(raw)) kind = 'quota'
    else if (/\b40[13]\b|PERMISSION_DENIED|UNAUTHENTICATED|API key not valid/i.test(raw)) kind = 'auth'
    else if (/\b404\b|NOT_FOUND/.test(raw)) kind = 'not_found'
    else if (/\b400\b|INVALID_ARGUMENT/.test(raw)) kind = 'bad_request'
    return new AiError(kind, getAiErrorMessage(error), error)
}

export function isQuotaError(error: unknown): boolean {
    return toAiError(error).kind === 'quota'
}

const clients = new Map<string, GoogleGenAI>()

function getClient(apiKey?: string): GoogleGenAI {
    if (!apiKey) throw new AiError('no_key', '請先在「設定」中輸入 Gemini API Key')
    let client = clients.get(apiKey)
    if (!client) {
        client = new GoogleGenAI({ apiKey })
        clients.set(apiKey, client)
    }
    return client
}

function searchEnabled(opts: AiRequestOptions): boolean {
    const enabled = opts.useSearch ?? opts.config?.enableGoogleSearch
    return buildAiTools(enabled).length > 0
}

function toContents(prompt: string | ChatTurn[]): string | Content[] {
    if (typeof prompt === 'string') return prompt
    // Gemini 要求 user / model 交錯；連續同角色的訊息（例如上一則回覆失敗）合併成一則
    const contents: Content[] = []
    for (const turn of prompt) {
        if (!turn.text) continue
        const last = contents[contents.length - 1]
        if (last && last.role === turn.role) {
            last.parts!.push({ text: turn.text })
        } else {
            contents.push({ role: turn.role, parts: [{ text: turn.text }] })
        }
    }
    return contents
}

type CallExtra = { responseMimeType?: string; responseSchema?: Schema; tools?: ReturnType<typeof buildAiTools> }

/** 送給 Gemini 的請求（直接呼叫與 App 代理共用同一份內容） */
function buildRequest(opts: AiRequestOptions, contents: string | Content[], extra: CallExtra) {
    return {
        model: resolveAiModel(opts.model || opts.config?.model),
        contents,
        config: {
            ...(opts.systemInstruction ? { systemInstruction: opts.systemInstruction } : {}),
            ...(extra.tools?.length ? { tools: extra.tools } : {}),
            ...(opts.quick ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            ...(extra.responseMimeType ? { responseMimeType: extra.responseMimeType } : {}),
            ...(extra.responseSchema ? { responseSchema: extra.responseSchema } : {}),
        },
    }
}

function emptyError(reason?: string): AiError {
    // 思考就把輸出額度用光了，一個字都沒寫出來
    if (reason === 'MAX_TOKENS') return new AiError('truncated', 'AI 這次想太久、沒寫完，請再試一次')
    return new AiError('empty', reason ? `AI 沒有回傳內容（${reason}），請換個說法再試一次` : 'AI 沒有回傳內容，請再試一次')
}

/** 核心呼叫：處理逾時、取消與錯誤轉換 */
async function call(opts: AiRequestOptions, contents: string | Content[], extra: CallExtra): Promise<string> {
    return (await callRaw(opts, contents, extra)).text
}

async function callRaw(opts: AiRequestOptions, contents: string | Content[], extra: CallExtra): Promise<{ text: string; finishReason: string }> {
    // 重問時先清掉上一次的搜尋建議，免得跟新結果對不起來
    if (opts.feature) setGrounding(opts.feature, null)
    const { grounding, ...res } = await callOnce(opts, contents, extra).catch(e => {
        // 有的模型不能調思考程度，會回 400：改用模型預設再問一次
        if (opts.quick && toAiError(e).kind === 'bad_request') return callOnce({ ...opts, quick: false }, contents, extra)
        throw e
    })
    if (opts.feature) setGrounding(opts.feature, grounding)
    return res
}

async function callOnce(opts: AiRequestOptions, contents: string | Content[], extra: CallExtra): Promise<{ text: string; finishReason: string; grounding: Grounding | null }> {
    const apiKey = opts.config?.apiKey
    const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
    const controller = new AbortController()
    const onAbort = () => controller.abort()
    if (opts.signal) {
        if (opts.signal.aborted) throw new AiError('aborted', '已取消 AI 請求')
        opts.signal.addEventListener('abort', onAbort, { once: true })
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
            controller.abort()
            reject(new AiError('timeout', `AI 回應逾時（超過 ${Math.max(1, Math.round(timeoutMs / 1000))} 秒），請稍後再試`))
        }, timeoutMs)
    })
    const aborted = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
            if (opts.signal?.aborted) reject(new AiError('aborted', '已取消 AI 請求'))
        }, { once: true })
    })

    try {
        const req = buildRequest(opts, contents, extra)
        if (!apiKey) {
            // 沒有自己的金鑰：走 App 提供的 AI（伺服器檢查登入、邀請碼與每日上限）
            const res = await Promise.race([proxyGenerate(req, controller.signal), timeout, aborted])
            const text = res.text?.trim() || ''
            if (!text) throw emptyError(res.blockReason)
            return { text, finishReason: res.finishReason || '', grounding: res.grounding || null }
        }
        const request = getClient(apiKey).models.generateContent({
            ...req,
            config: { ...req.config, abortSignal: controller.signal },
        })
        const res = await Promise.race([request, timeout, aborted])
        const text = res.text?.trim() || ''
        const finishReason = String(res.candidates?.[0]?.finishReason || '')
        if (!text) throw emptyError(res.promptFeedback?.blockReason || finishReason)
        return { text, finishReason, grounding: groundingOf(res) }
    } catch (e) {
        throw toAiError(e)
    } finally {
        clearTimeout(timer)
        opts.signal?.removeEventListener('abort', onAbort)
    }
}

/** 一般文字輸出（依設定使用 Google 搜尋） */
export async function generateText(opts: AiRequestOptions & { prompt: string | ChatTurn[] }): Promise<string> {
    return call(opts, toContents(opts.prompt), { tools: buildAiTools(searchEnabled(opts)) })
}

/**
 * 多輪對話：`history` 需包含「這一次」使用者的訊息作為最後一則。
 * 採用無狀態的 generateContent，避免 chats.sendMessage 再送一次同一則訊息。
 */
export async function chat(opts: AiRequestOptions & { history: ChatTurn[] }): Promise<string> {
    return generateText({ ...opts, prompt: opts.history })
}

/** 從文字中盡量取出 JSON（容忍 ```json 區塊或前後說明文字） */
export function parseJsonLoose<T = unknown>(text: string): T {
    const cleaned = text.replace(/```(?:json)?/gi, '').trim()
    try {
        return JSON.parse(cleaned) as T
    } catch {
        const objStart = cleaned.indexOf('{')
        const arrStart = cleaned.indexOf('[')
        const useArray = arrStart !== -1 && (objStart === -1 || arrStart < objStart)
        const start = useArray ? arrStart : objStart
        const end = cleaned.lastIndexOf(useArray ? ']' : '}')
        if (start !== -1 && end > start) {
            try {
                return JSON.parse(cleaned.slice(start, end + 1)) as T
            } catch {
                // 落到下方統一錯誤
            }
        }
        throw new AiError('parse', 'AI 回傳的格式無法解析，請再試一次')
    }
}

/**
 * 結構化 JSON 輸出。
 *
 * Gemini 2.5 系列無法同時使用 Google 搜尋與 responseSchema，所以：
 * - 未開啟搜尋：使用 responseMimeType + responseSchema，由 API 保證格式
 * - 開啟搜尋：改用搜尋工具，並把 schema 附在提示詞中，回傳後寬鬆解析
 */
export async function generateJson<T = unknown>(opts: AiRequestOptions & { prompt: string; schema: Schema }): Promise<T> {
    if (searchEnabled(opts)) {
        const prompt = `${opts.prompt}\n\n請只輸出一個符合下列 JSON Schema 的 JSON，不要加上 markdown 或其他說明文字：\n${JSON.stringify(opts.schema)}`
        const { text, finishReason } = await callRaw(opts, prompt, { tools: buildAiTools(true) })
        return parseJsonOrTruncated<T>(text, finishReason)
    }
    const { text, finishReason } = await callRaw(opts, opts.prompt, { responseMimeType: 'application/json', responseSchema: opts.schema })
    return parseJsonOrTruncated<T>(text, finishReason)
}

/** 解析失敗又剛好碰到輸出上限，就回報「被截斷」，呼叫端可以改用精簡版重試 */
export function parseJsonOrTruncated<T>(text: string, finishReason?: string): T {
    try {
        return parseJsonLoose<T>(text)
    } catch (e) {
        if (finishReason === 'MAX_TOKENS') throw new AiError('truncated', 'AI 這次寫太長被截斷了，請再試一次', e)
        throw e
    }
}

/**
 * 用使用者的 API Key 查詢可用的 Gemini 模型（Gemini API models.list）。
 * 注意：清單代表「這把 Key 看得到的模型」，不代表一定有配額，Preview 模型在免費 Key 上仍可能 429。
 */
export async function listAvailableModels(apiKey: string, timeoutMs = 15_000): Promise<AiModelOption[]> {
    const client = getClient(apiKey)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        const models = []
        const pager = await client.models.list({ config: { pageSize: 100, abortSignal: controller.signal } })
        for await (const m of pager) models.push(m)
        const options = toModelOptions(models)
        if (!options.length) throw new AiError('empty', '這把 API Key 沒有可用的 Gemini 文字模型')
        return options
    } catch (e) {
        if (controller.signal.aborted) throw new AiError('timeout', '取得模型清單逾時，請稍後再試', e)
        throw toAiError(e)
    } finally {
        clearTimeout(timer)
    }
}

/** 一張圖片（base64，不含 data: 前綴） */
export interface AiImage {
    mimeType: string
    data: string
}

/** data URL → AiImage */
export function dataUrlToAiImage(dataUrl: string): AiImage {
    const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl)
    if (!m) throw new AiError('bad_request', '圖片格式不正確')
    return { mimeType: m[1], data: m[2] }
}

/** 看圖回答並輸出結構化 JSON（拍收據、拍菜單）；看圖不搭配 Google 搜尋 */
export async function generateJsonFromImage<T = unknown>(opts: AiRequestOptions & { prompt: string; image: AiImage; schema: Schema }): Promise<T> {
    const contents: Content[] = [{ role: 'user', parts: [{ inlineData: opts.image }, { text: opts.prompt }] }]
    const text = await call(opts, contents, { responseMimeType: 'application/json', responseSchema: opts.schema })
    return parseJsonLoose<T>(text)
}
