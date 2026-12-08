import { reactive } from 'vue'

export type SnapMode = 'receipt' | 'menu'

/** AI 拍拍視窗（全域一個，掛在 App.vue）：任何頁面都能叫出來 */
export const aiSnap = reactive<{ open: boolean; mode: SnapMode }>({ open: false, mode: 'receipt' })

export function openAiSnap(mode: SnapMode = 'receipt') {
    aiSnap.mode = mode
    aiSnap.open = true
}
