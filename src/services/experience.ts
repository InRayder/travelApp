/**
 * 經驗回流：讀旅行護照、管「要不要參考過去的旅行」的開關。
 *
 * 總開關存在這台裝置（設定 → AI）：關掉後 AI 不拿到偏好摘要、體檢不提醒踩雷、
 * 精靈與攻略頁也不主動列出沒去成的地方（攻略頁的「從過去的行程帶入」按了還是能用）。
 * 每次使用時也可以個別取消（精靈、AI 助理、依票數排都有勾選）。
 */
import { computed, reactive } from 'vue'
import { passportEntries } from './passport'
import type { PassportEntry } from '../utils/passport'
import { dislikedPlaces, historyCount, preferenceSummary } from '../utils/experience'

const PREF_KEY = 'easy_trip_experience_v1'

function loadPref(): boolean {
    try {
        const raw = JSON.parse(localStorage.getItem(PREF_KEY) || '{}')
        return raw?.useHistory !== false
    } catch {
        return true
    }
}

export const experience = reactive({
    /** 總開關：AI 與體檢參考我過去的旅行（預設開） */
    useHistory: loadPref(),
})

export function setUseHistory(on: boolean) {
    experience.useHistory = on
    try { localStorage.setItem(PREF_KEY, JSON.stringify({ useHistory: on })) } catch { /* 存不了就只在這次有效 */ }
}

/** 目前這趟自己的護照頁不算「過去」 */
export function pastEntries(current?: { id?: string; title?: string; startDate?: string }): Record<string, PassportEntry> {
    const all = passportEntries.value
    if (!current) return all
    return Object.fromEntries(Object.entries(all).filter(([id, e]) =>
        id !== current.id && !(current.title && e.title === current.title && e.start === current.startDate)))
}

/** 有幾趟可以參考 */
export const pastTripCount = (current?: { id?: string; title?: string; startDate?: string }) => historyCount(pastEntries(current))

/**
 * 給 AI 的偏好摘要。總開關關掉、或這次取消勾選（use=false）就回傳空字串。
 */
export function historyFor(current?: { id?: string; title?: string; startDate?: string }, use = true): string {
    if (!experience.useHistory || !use) return ''
    return preferenceSummary(pastEntries(current))
}

/** 體檢用：踩雷過的地方（總開關關掉就是空的） */
export const dislikedFor = (current?: { id?: string; title?: string; startDate?: string }) =>
    (experience.useHistory ? dislikedPlaces(pastEntries(current)) : [])

export const hasPassport = computed(() => Object.keys(passportEntries.value).length > 0)
