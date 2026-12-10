/**
 * Gemini AI 模型統一管理
 *
 * 目的：所有可供選擇的 Gemini 模型版本、預設值與快速模型都集中於此檔案維護，
 * 避免同樣的模型字串（如 'gemini-3.8-flash'）散落在各個元件與服務中。
 *
 * 新增、更新或下架 Gemini 模型版本時，只需修改本檔案，
 * SettingsModal 下拉選單與所有 AI 呼叫點都會自動同步。
 */

export interface AiModelOption {
    /** 傳給 Gemini API 的模型代號 */
    value: string
    /** 顯示於「設定」→「模型選擇」下拉選單的名稱 */
    label: string
}

/** 使用者可於「設定」中選擇的模型清單（SettingsModal 下拉選單的唯一資料來源）
 *  穩定版（GA）排在前面優先推薦；Preview 版本的免費配額通常非常有限甚至為 0，
 *  未綁定 Google Cloud 帳單的 API Key 使用 Preview 模型很容易遇到 429 配額錯誤，故加上提示標籤。
 */
export const AI_MODEL_OPTIONS: AiModelOption[] = [
    { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (推薦・穩定版)' },
    { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (穩定版)' },
    { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (最快速・穩定版)' },
    { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (新一代・想得比較久、費用較高)' },
    { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview (深度推理・Preview，免費額度有限)' },
]

/** 使用者尚未於設定中選擇模型時的預設值，也是新使用者/重置資料後的初始設定值 */
export const DEFAULT_AI_MODEL = 'gemini-3.8-flash'

/** 固定用於輕量、即時任務（例如即時翻譯）的模型，不受使用者設定影響 */
export const FAST_AI_MODEL = 'gemini-3.5-flash-lite'

/** Google 已不開放給新使用者的舊模型：設定裡存的是這些就自動換成新的，避免 404 */
export const RETIRED_AI_MODELS: Record<string, string> = {
    'gemini-2.5-flash': DEFAULT_AI_MODEL,
    'gemini-2.5-flash-lite': FAST_AI_MODEL,
    'gemini-2.5-pro': DEFAULT_AI_MODEL,
    'gemini-3.7-flash': DEFAULT_AI_MODEL,
    'gemini-2.0-flash': DEFAULT_AI_MODEL,
    'gemini-2.0-flash-lite': FAST_AI_MODEL,
    'gemini-1.5-flash': DEFAULT_AI_MODEL,
    'gemini-1.5-pro': DEFAULT_AI_MODEL,
}

/** 使用者尚未於設定中設定「Google 即時搜尋」開關時的預設值（維持既有行為：預設開啟） */
export const DEFAULT_ENABLE_GOOGLE_SEARCH = true

/**
 * 解析實際要使用的模型名稱：
 * 優先使用傳入的模型（例如使用者於設定中選擇的值），若為空則回退至 {@link DEFAULT_AI_MODEL}；
 * 已下架的舊模型自動換成對應的新模型。
 */
export function resolveAiModel(model?: string | null): string {
    const m = (model || '').replace(/^models\//, '')
    if (!m) return DEFAULT_AI_MODEL
    return RETIRED_AI_MODELS[m] || m
}

/**
 * 根據使用者設定組出 Gemini API 呼叫用的 tools 參數。
 * 免費版 API Key 對「Grounding with Google Search」的配額非常有限（尤其 Gemini 3 系列），
 * 讓使用者可於設定中關閉此功能以節省配額；未設定時預設開啟（維持既有行為）。
 */
export function buildAiTools(enableGoogleSearch?: boolean): { googleSearch: {} }[] {
    const enabled = enableGoogleSearch ?? DEFAULT_ENABLE_GOOGLE_SEARCH
    return enabled ? [{ googleSearch: {} }] : []
}

/**
 * 將 Gemini API 拋出的錯誤轉換為對使用者友善、可理解的中文說明。
 *
 * Gemini API 的錯誤內容通常是一段 JSON 字串（包在 Error.message 裡），
 * 直接顯示給使用者難以理解。此函式嘗試解析出 code/status，
 * 並針對常見情況（配額用盡、API Key 無效、模型不存在等）給出明確、可採取行動的說明，
 * 而非直接把原始錯誤訊息丟給使用者。
 */
export function getAiErrorMessage(error: unknown): string {
    const raw = error instanceof Error ? error.message : String(error)

    let code: number | undefined
    let status: string | undefined
    let apiMessage: string | undefined
    try {
        const jsonMatch = raw.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0])
            code = parsed?.error?.code
            status = parsed?.error?.status
            apiMessage = parsed?.error?.message
        }
    } catch {
        // 無法解析成 JSON 就直接使用原始訊息
    }

    if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
        return '已超過 Gemini API 使用配額（429 Quota Exceeded）。常見原因：① 此 API Key 尚未在 Google Cloud 綁定帳單，較新的 Preview 模型（如 Gemini 3 系列）在免費額度下配額非常有限，很容易被用完；② 短時間內請求過於頻繁。建議：改用「設定」中標示「穩定版」的模型，或至 Google AI Studio 綁定帳單以提高配額。'
    }
    const detail = apiMessage || raw
    if (/spend cap|spending cap|spend limit/i.test(detail)) {
        return '這把 Gemini API Key 所在專案的「支出上限」到了，Google 暫停了這個專案的 AI（同專案的 Key 都不能用）。到 Google AI Studio 的帳單／支出上限調高，或等下個計費週期。'
    }
    if (/API_KEY_INVALID|API key not valid|API key expired/i.test(raw)) {
        return 'Gemini API Key 無效（打錯、被刪除或已過期），請至「設定 → AI 助手」重新貼上 Google AI Studio 上的 Key。'
    }
    if (/leaked/i.test(detail)) {
        return 'Google 判定這把 Gemini API Key 已外流並自動停用了。請到 Google AI Studio 建一把新的，貼到「設定 → AI 助手」。'
    }
    if (/denied access/i.test(detail)) {
        return 'Google 停用了這把 Key 所在專案的 Gemini API 使用權（同一個專案的 Key 都會失敗）。請到 Google AI Studio 確認專案狀態或申訴，或改用其他專案的 Key。'
    }
    if (/referer|referrer|API_KEY_HTTP_REFERRER_BLOCKED|API_KEY_SERVICE_BLOCKED|are blocked/i.test(detail)) {
        return `這把 Gemini API Key 設了使用限制（網站或 API 限制），擋掉了這個 App。請到 Google Cloud Console 的金鑰設定放寬限制。詳細訊息：${detail}`
    }
    if (/SERVICE_DISABLED|has not been used in project|is disabled/i.test(detail)) {
        return `這把 Key 所在的專案沒有啟用 Generative Language API，請到 Google Cloud Console 啟用。詳細訊息：${detail}`
    }
    if (code === 401 || code === 403 || status === 'PERMISSION_DENIED' || status === 'UNAUTHENTICATED') {
        return `API Key 無效或權限不足，請至「設定」重新確認 Gemini API Key 是否正確、是否已啟用。Google 的說明：${detail}`
    }
    if (code === 404 || status === 'NOT_FOUND') {
        return `找不到指定的模型（404），該模型可能已下架或名稱已變更。詳細訊息：${apiMessage || raw}`
    }
    if (code === 400 || status === 'INVALID_ARGUMENT') {
        return `請求參數有誤（400）：${apiMessage || raw}`
    }

    return apiMessage || raw || '發生未知錯誤，請稍後再試。'
}

/** 不適合拿來做文字生成／聊天的模型（語音、圖片、嵌入、即時串流等），從 API 清單中排除 */
const NON_CHAT_MODEL_PATTERN = /(embedding|embed|tts|image|imagen|veo|live|audio|native|robotics|computer-use|aqa|learnlm|gemma)/i

function isPreviewModel(id: string): boolean {
    return /(preview|exp)/i.test(id)
}

/**
 * 把 Gemini API `models.list` 回傳的模型轉成下拉選單選項：
 * - 只留支援 generateContent 的 Gemini 文字模型
 * - 穩定版排前面、Preview 版排後面並加上配額提示
 * - 已知模型沿用 {@link AI_MODEL_OPTIONS} 的中文標籤
 */
export function toModelOptions(models: { name?: string; displayName?: string; supportedActions?: string[] }[]): AiModelOption[] {
    const known = new Map(AI_MODEL_OPTIONS.map(o => [o.value, o.label]))
    const seen = new Set<string>()
    const options: (AiModelOption & { preview: boolean })[] = []
    for (const m of models) {
        const id = (m.name || '').replace(/^models\//, '')
        if (!id.startsWith('gemini') || seen.has(id)) continue
        if (m.supportedActions && !m.supportedActions.includes('generateContent')) continue
        if (NON_CHAT_MODEL_PATTERN.test(id)) continue
        seen.add(id)
        const preview = isPreviewModel(id)
        const label = known.get(id) || `${m.displayName || id}${preview ? ' (Preview，免費額度有限)' : ' (穩定版)'}`
        options.push({ value: id, label, preview })
    }
    // 預設模型放最前面，其次穩定版優先；同類中依版本號由新到舊
    options.sort((a, b) =>
        Number(b.value === DEFAULT_AI_MODEL) - Number(a.value === DEFAULT_AI_MODEL)
        || Number(a.preview) - Number(b.preview)
        || b.value.localeCompare(a.value, undefined, { numeric: true }))
    return options.map(({ value, label }) => ({ value, label }))
}

/** 從 API 取得的模型清單會存在 localStorage；只存 API Key 末幾碼當作識別，不存完整 Key */
const MODEL_CACHE_KEY = 'travelApp.aiModelOptions'

export interface CachedModelOptions {
    keyHint: string
    fetchedAt: number
    options: AiModelOption[]
}

function keyHint(apiKey: string): string {
    return apiKey.slice(-6)
}

export function loadCachedModelOptions(apiKey?: string): CachedModelOptions | null {
    if (!apiKey) return null
    try {
        const raw = localStorage.getItem(MODEL_CACHE_KEY)
        if (!raw) return null
        const data = JSON.parse(raw) as CachedModelOptions
        if (data.keyHint !== keyHint(apiKey) || !Array.isArray(data.options) || !data.options.length) return null
        return data
    } catch {
        return null
    }
}

export function saveCachedModelOptions(apiKey: string, options: AiModelOption[]): CachedModelOptions {
    const data: CachedModelOptions = { keyHint: keyHint(apiKey), fetchedAt: Date.now(), options }
    try {
        localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify(data))
    } catch {
        // 無法寫入（例如無痕模式空間不足）就只用記憶體中的結果
    }
    return data
}
