import { reactive } from 'vue'

/** day：4 月 1 日自動出現；preview：網址加 ?fools=1；egg：連點版本號找到的彩蛋 */
export type FoolsFrom = 'day' | 'preview' | 'egg'

/** 愚人節影片（全域一個，掛在 App.vue） */
export const fools = reactive<{ open: boolean; from: FoolsFrom }>({ open: false, from: 'day' })

export function openFools(from: FoolsFrom): void {
    fools.from = from
    fools.open = true
}
