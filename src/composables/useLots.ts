import { reactive } from 'vue'

/** 阿琵抽籤的視窗（掛在 App.vue）：今天頁和阿琵的快速動作都能叫出來。day 是要排進第幾天 */
export const lotSheet = reactive({ open: false, day: -1 })
export function openLots(day: number) { Object.assign(lotSheet, { open: true, day }) }
