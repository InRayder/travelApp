import { computed } from 'vue'
import { useTripStore } from '../stores/trip'
import { aiAccess } from '../services/aiProxy'

/**
 * 現在能不能用 AI：填了自己的 Gemini API Key，或登入且兌換過邀請碼（App 提供的 AI）。
 * 各個 AI 按鈕、AI 助理都用這個判斷，不要再只看 apiKey。
 */
export function useAiAvailable() {
    const store = useTripStore()
    return computed(() => !!store.settings.aiSettings?.apiKey || (aiAccess.available && aiAccess.hasAccess))
}
