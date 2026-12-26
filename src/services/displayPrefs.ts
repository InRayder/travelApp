import { reactive } from 'vue'
import type { Settings } from '../stores/types'
import type { MapStyleId } from '../utils/mapTiles'

/**
 * 顯示與語音：時間格式、地圖樣式、念外語的聲音。個人習慣，只存在這台裝置。
 * 以前存在和旅伴共用的行程設定裡；那些欄位留著給還沒更新的旅伴用，新版只在第一次拿來當起點，之後不再寫入。
 */
interface DisplayPrefs {
    timeFormat: Settings['timeFormat']
    mapStyle?: MapStyleId
    /** 每種語言各選各的（語言代碼 → 聲音），去韓國不會用到日語的聲音 */
    voices: Record<string, string>
}

const KEY = 'easy_trip_display_v1'
const defaults = (): DisplayPrefs => ({ timeFormat: '24h', mapStyle: undefined, voices: {} })

function read(): DisplayPrefs | null {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
        if (!saved || typeof saved !== 'object') return null
        return {
            timeFormat: saved.timeFormat === '12h' ? '12h' : '24h',
            mapStyle: saved.mapStyle,
            voices: saved.voices && typeof saved.voices === 'object' ? saved.voices : {}
        }
    } catch { return null }
}

export const displayPrefs = reactive<DisplayPrefs>(read() || defaults())

export function setDisplay(patch: Partial<DisplayPrefs>): void {
    Object.assign(displayPrefs, patch)
    try { localStorage.setItem(KEY, JSON.stringify(displayPrefs)) } catch { /* 無痕模式存不了，這次先用 */ }
}

/** 更新後第一次打開：沿用這趟原本的時間格式和地圖樣式，畫面才不會突然改變 */
export function seedDisplay(trip: Partial<Settings>): void {
    if (read()) return
    setDisplay({ timeFormat: trip.timeFormat === '12h' ? '12h' : '24h', mapStyle: trip.mapStyle })
}

const langOf = (language: string) => language.split('-')[0].toLowerCase()

/** 念這種語言用哪個聲音；這台沒選過就沿用行程裡原本的，空字串是預設語音 */
export function voiceFor(language: string, tripVoice?: string): string {
    return displayPrefs.voices[langOf(language)] ?? tripVoice ?? ''
}

export function setVoice(language: string, voiceURI: string): void {
    setDisplay({ voices: { ...displayPrefs.voices, [langOf(language)]: voiceURI } })
}

/** 測試用：回到這台裝置存的樣子 */
export function reloadDisplay(): void {
    Object.assign(displayPrefs, defaults(), read())
}
