/**
 * App 提供的 AI（邀請碼制）共用邏輯：設定、日期、邀請碼格式、請求檢查。
 * 這裡都是純函式，不碰 Firebase 或網路，方便單元測試（api/_lib/__tests__）。
 *
 * 檔名以底線開頭的資料夾不會被 Vercel 當成 API 端點。
 */

/** 沒有在 Vercel 設定 AI_ALLOWED_MODELS 時允許的模型（跟 src/services/aiModels.ts 的穩定版一致） */
export const DEFAULT_ALLOWED_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']
export const DEFAULT_MODEL = 'gemini-3.8-flash'

export const LIMITS = {
    /** 所有文字加起來的字數上限（行程 JSON 很長，放寬一點） */
    maxTextChars: 300_000,
    maxSystemChars: 60_000,
    maxSchemaChars: 30_000,
    /** 圖片（之後拍收據、菜單用）：最多 4 張，base64 合計 3.5 MB 以內（Vercel 請求上限 4.5 MB） */
    maxImages: 4,
    maxImageBase64Chars: 3_500_000,
    maxOutputTokens: 8192,
    maxTurns: 80,
}

const toInt = (value, fallback) => {
    const n = Number.parseInt(String(value ?? ''), 10)
    return Number.isFinite(n) && n >= 0 ? n : fallback
}

const toList = (value) => String(value || '').split(',').map(s => s.trim()).filter(Boolean)

/** 從環境變數讀設定（每次請求讀一次，改了 Vercel 設定重新部署即生效） */
export function readConfig(env = process.env) {
    const allowedModels = toList(env.AI_ALLOWED_MODELS)
    const models = allowedModels.length ? allowedModels : DEFAULT_ALLOWED_MODELS
    const defaultModel = env.AI_DEFAULT_MODEL && models.includes(env.AI_DEFAULT_MODEL) ? env.AI_DEFAULT_MODEL : models[0] || DEFAULT_MODEL
    return {
        disabled: env.AI_DISABLED === '1' || env.AI_DISABLED === 'true',
        hasKey: Boolean(env.GEMINI_API_KEY),
        perUserLimit: toInt(env.AI_DAILY_LIMIT_PER_USER, 50),
        totalLimit: toInt(env.AI_DAILY_LIMIT_TOTAL, 500),
        allowSearch: env.AI_ALLOW_SEARCH !== '0' && env.AI_ALLOW_SEARCH !== 'false',
        models,
        defaultModel,
        adminEmails: toList(env.AI_ADMIN_EMAILS).map(e => e.toLowerCase()),
    }
}

/** 台灣時間的日期（YYYY-MM-DD），每日上限在台灣時間午夜歸零 */
export function taipeiDayKey(now = new Date()) {
    const t = new Date(now.getTime() + 8 * 60 * 60 * 1000)
    return t.toISOString().slice(0, 10)
}

// 去掉容易看錯的 0 O 1 I L
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** 產生邀請碼，格式 XXXX-XXXX；randomBytes 由呼叫端傳入（伺服器用 crypto.randomBytes） */
export function makeInviteCode(randomBytes) {
    const bytes = randomBytes(8)
    let code = ''
    for (let i = 0; i < 8; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
    return `${code.slice(0, 4)}-${code.slice(4)}`
}

/** 使用者輸入的邀請碼：去空白與連字號、轉大寫；格式不對回傳空字串 */
export function normalizeInviteCode(input) {
    const raw = String(input || '').toUpperCase().replace(/[\s-]/g, '')
    if (!/^[A-Z0-9]{8}$/.test(raw)) return ''
    return `${raw.slice(0, 4)}-${raw.slice(4)}`
}

/** 檢查邀請碼能不能用；可以用回傳空字串，不行回傳原因 */
export function inviteProblem(invite, now = new Date()) {
    if (!invite) return '邀請碼不存在'
    if (invite.revoked) return '這個邀請碼已作廢'
    const expiresAt = invite.expiresAt?.toDate ? invite.expiresAt.toDate() : invite.expiresAt ? new Date(invite.expiresAt) : null
    if (expiresAt && expiresAt.getTime() < now.getTime()) return '這個邀請碼已過期'
    if (invite.maxUses && (invite.uses || 0) >= invite.maxUses) return '這個邀請碼已經用完了'
    return ''
}

/** 這個人今天的上限：個人設定 > 邀請碼設定 > 全站預設 */
export function userDailyLimit(access, config) {
    const own = access?.dailyLimit
    return Number.isInteger(own) && own >= 0 ? own : config.perUserLimit
}

/**
 * 檢查今天還能不能呼叫，回傳 { ok, used, limit, reason }。
 * usage = 今天的用量文件 { total, users: { [uid]: n } }
 */
export function checkQuota(usage, uid, limit, totalLimit) {
    const used = usage?.users?.[uid] || 0
    const total = usage?.total || 0
    if (used >= limit) return { ok: false, used, limit, reason: 'user' }
    if (total >= totalLimit) return { ok: false, used, limit, reason: 'total' }
    return { ok: true, used, limit, reason: '' }
}

export class RequestError extends Error {
    constructor(status, code, message) {
        super(message)
        this.status = status
        this.code = code
    }
}

const bad = (message) => new RequestError(400, 'bad_request', message)

function cleanPart(part, counters) {
    if (part && typeof part.text === 'string') {
        counters.text += part.text.length
        return { text: part.text }
    }
    const inline = part?.inlineData
    if (inline && typeof inline.data === 'string' && typeof inline.mimeType === 'string') {
        if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(inline.mimeType)) throw bad('只接受 JPEG、PNG、WebP、HEIC 圖片')
        counters.images += 1
        counters.imageChars += inline.data.length
        return { inlineData: { mimeType: inline.mimeType, data: inline.data } }
    }
    throw bad('不支援的內容格式')
}

/**
 * 檢查並整理前端送來的 generateContent 請求，只留下允許的欄位。
 * 不在白名單的模型改用預設模型；Google 搜尋依設定決定能不能用。
 */
export function sanitizeGenerateRequest(body, config) {
    if (!body || typeof body !== 'object') throw bad('請求格式錯誤')
    const counters = { text: 0, images: 0, imageChars: 0 }

    let contents
    if (typeof body.contents === 'string') {
        counters.text += body.contents.length
        contents = body.contents
    } else if (Array.isArray(body.contents)) {
        if (body.contents.length === 0 || body.contents.length > LIMITS.maxTurns) throw bad('對話長度不正確')
        contents = body.contents.map(turn => {
            if (!turn || !['user', 'model'].includes(turn.role) || !Array.isArray(turn.parts) || !turn.parts.length) throw bad('對話格式錯誤')
            return { role: turn.role, parts: turn.parts.map(p => cleanPart(p, counters)) }
        })
    } else {
        throw bad('缺少內容')
    }

    const src = body.config && typeof body.config === 'object' ? body.config : {}
    const out = {}
    if (src.systemInstruction !== undefined) {
        if (typeof src.systemInstruction !== 'string' || src.systemInstruction.length > LIMITS.maxSystemChars) throw bad('系統提示太長')
        if (src.systemInstruction) out.systemInstruction = src.systemInstruction
    }
    if (src.responseMimeType !== undefined) {
        if (!['application/json', 'text/plain'].includes(src.responseMimeType)) throw bad('不支援的輸出格式')
        out.responseMimeType = src.responseMimeType
    }
    if (src.responseSchema !== undefined) {
        if (!src.responseSchema || typeof src.responseSchema !== 'object' || JSON.stringify(src.responseSchema).length > LIMITS.maxSchemaChars) throw bad('輸出格式定義錯誤')
        out.responseSchema = src.responseSchema
    }
    if (src.tools !== undefined) {
        const onlySearch = Array.isArray(src.tools) && src.tools.every(t => t && typeof t === 'object' && Object.keys(t).length === 1 && t.googleSearch)
        if (!onlySearch) throw bad('不支援的工具')
        if (config.allowSearch && src.tools.length) out.tools = [{ googleSearch: {} }]
    }
    const requested = Number(src.maxOutputTokens)
    out.maxOutputTokens = Number.isFinite(requested) && requested > 0 ? Math.min(requested, LIMITS.maxOutputTokens) : LIMITS.maxOutputTokens

    if (counters.text > LIMITS.maxTextChars) throw bad('內容太長，請縮短後再試')
    if (counters.images > LIMITS.maxImages || counters.imageChars > LIMITS.maxImageBase64Chars) throw bad('圖片太多或太大')

    const model = typeof body.model === 'string' && config.models.includes(body.model) ? body.model : config.defaultModel
    return { model, contents, config: out }
}

/** 錯誤訊息裡如果出現金鑰（理論上不會）一律遮掉，避免回傳給瀏覽器 */
export function redactSecrets(message, secrets) {
    let text = String(message || '')
    for (const s of secrets) {
        if (s && s.length >= 8) text = text.split(s).join('***')
    }
    return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, '***')
}
