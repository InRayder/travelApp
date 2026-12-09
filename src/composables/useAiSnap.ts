import { reactive } from 'vue'

export type SnapMode = 'receipt' | 'menu'

/** AI 拍拍視窗（全域一個，掛在 App.vue）：任何頁面都能叫出來 */
export const aiSnap = reactive<{ open: boolean; mode: SnapMode; preset: string }>({ open: false, mode: 'receipt', preset: '' })

/** preset：已經有的照片（例如分享進來的圖片，data URL），打開就直接分析 */
export function openAiSnap(mode: SnapMode = 'receipt', preset = '') {
    aiSnap.mode = mode
    aiSnap.preset = preset
    aiSnap.open = true
}
