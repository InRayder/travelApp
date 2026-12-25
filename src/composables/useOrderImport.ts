import { reactive } from 'vue'

/** 匯入訂單視窗（全域一個，掛在 App.vue）：預訂總表、貼上分享都能叫出來 */
export const orderImport = reactive<{ open: boolean; file: File | null }>({ open: false, file: null })

/** file：已經有的檔案（例如從其他 App 分享進來的），打開就直接讀 */
export function openOrderImport(file: File | null = null) {
    orderImport.file = file
    orderImport.open = true
}
