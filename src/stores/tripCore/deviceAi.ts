import { DEFAULT_AI_MODEL } from '../../services/aiModels'
import type { Settings } from '../types'

/**
 * AI 設定（含 Gemini API Key）只存在這台裝置，不跟著行程存檔、匯出或同步到雲端。
 * 行程可以分享給旅伴，金鑰不行；也讓同一台裝置上的所有行程共用同一組 AI 設定。
 */
export type AiSettings = NonNullable<Settings['aiSettings']>

export const DEVICE_AI_STORAGE_KEY = 'easy_trip_ai_settings_v1'

export function createDefaultAiSettings(): AiSettings {
    return { apiKey: '', model: DEFAULT_AI_MODEL }
}

/** 讀取裝置上的 AI 設定；從未存過時回傳 null（讓呼叫端決定要不要從舊行程資料搬過來） */
export function loadDeviceAiSettings(): AiSettings | null {
    const raw = localStorage.getItem(DEVICE_AI_STORAGE_KEY)
    if (!raw) return null
    try {
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object') return null
        return { ...createDefaultAiSettings(), ...parsed }
    } catch {
        return null
    }
}

export function saveDeviceAiSettings(ai: AiSettings | undefined) {
    if (!ai) return
    localStorage.setItem(DEVICE_AI_STORAGE_KEY, JSON.stringify(ai))
}

/**
 * 決定載入行程後要用的 AI 設定：裝置上有就用裝置的；
 * 沒有（舊版使用者第一次升級）就把行程裡的舊設定搬到裝置上。
 */
export function resolveAiSettings(fromTrip: AiSettings | undefined): AiSettings {
    const device = loadDeviceAiSettings()
    if (device) return device
    const migrated = { ...createDefaultAiSettings(), ...(fromTrip || {}) }
    if (fromTrip?.apiKey) saveDeviceAiSettings(migrated)
    return migrated
}

/** 存檔／上傳用：去掉 AI 設定的行程設定 */
export function stripAiSettings(settings: Settings): Omit<Settings, 'aiSettings'> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { aiSettings, ...rest } = settings
    return rest
}
