import { reactive } from 'vue'

/** day：4 月 1 日自動出現；preview：網址加 ?fools=1；egg：連點版本號找到的彩蛋 */
export type FoolsFrom = 'day' | 'preview' | 'egg'

const FOUND_KEY = 'easy_trip_fools_found_v1'
function wasFound(): boolean {
    try { return localStorage.getItem(FOUND_KEY) === '1' } catch { return false }
}

/** 愚人節影片（全域一個，掛在 App.vue）。found：這台裝置看過了，使用說明才列出這一項 */
export const fools = reactive<{ open: boolean; from: FoolsFrom; found: boolean }>({ open: false, from: 'day', found: wasFound() })

export function openFools(from: FoolsFrom): void {
    fools.from = from
    fools.open = true
}

export function markFoolsFound(): void {
    fools.found = true
    try { localStorage.setItem(FOUND_KEY, '1') } catch { /* 無痕模式存不了，這次開著的時候看得到 */ }
}
