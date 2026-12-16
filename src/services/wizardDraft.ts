/**
 * 「AI 幫我排一趟」的草稿：回答、大綱、排好的每一天即時存在這台裝置（localStorage）。
 * 不小心關掉視窗、重新整理或手機把頁面收掉，下次打開精靈可以接著排，排好的天不會重扣 AI 次數。
 * 建立行程或按「重新開始」就清掉；超過 14 天的草稿視為過期。
 * 在現有行程補排空白的天用另一把 key（fillDraftKey），每個行程各自一份，跟開新行程的草稿互不影響。
 */
export const WIZARD_DRAFT_KEY = 'easytrip_wizard_draft_v1'
export const WIZARD_DRAFT_TTL_MS = 14 * 86_400_000
export const fillDraftKey = (tripId: string) => `${WIZARD_DRAFT_KEY}:fill:${tripId}`

export interface WizardDraft<T = Record<string, unknown>> {
    v: 1
    savedAt: number
    data: T
}

export function saveWizardDraft<T>(data: T, now = Date.now(), key = WIZARD_DRAFT_KEY): void {
    try {
        localStorage.setItem(key, JSON.stringify({ v: 1, savedAt: now, data } satisfies WizardDraft<T>))
    } catch (e) {
        // 空間不夠或無痕模式：存不了就算了，不影響排行程
        console.warn('AI 排行程草稿存不進去', e)
    }
}

export function loadWizardDraft<T>(now = Date.now(), key = WIZARD_DRAFT_KEY): WizardDraft<T> | null {
    try {
        const raw = localStorage.getItem(key)
        if (!raw) return null
        const d = JSON.parse(raw) as WizardDraft<T>
        if (d?.v !== 1 || !d.data || typeof d.savedAt !== 'number' || now - d.savedAt > WIZARD_DRAFT_TTL_MS) {
            localStorage.removeItem(key)
            return null
        }
        return d
    } catch {
        localStorage.removeItem(key)
        return null
    }
}

export function clearWizardDraft(key = WIZARD_DRAFT_KEY): void {
    try {
        localStorage.removeItem(key)
    } catch {
        // 忽略
    }
}
