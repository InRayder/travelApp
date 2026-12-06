/**
 * Vlog Studio 跨元件的 UI 狀態：小百科、3D 模擬器、提示訊息
 * 任何子元件都可以打開，由 VlogScriptView 統一掛載
 */
import { reactive } from 'vue'
import type { PoseKind } from '../data/vlog/cameraPoses'
import type { VlogMove } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'

export const vlogUi = reactive({
    guide: { open: false, section: 'start', focus: '' as string },
    sim: { open: false, kind: 'move' as 'move' | PoseKind, key: 'dolly' as string },
    dark: false,
})

export function openGuide(section = 'start', focus = '') {
    vlogUi.guide = { open: true, section, focus }
}

export function openMoveSim(move: VlogMove) {
    vlogUi.sim = { open: true, kind: 'move', key: move }
}

export function openPoseSim(kind: PoseKind, key?: string) {
    vlogUi.sim = { open: true, kind, key: key || (kind === 'size' ? 'LS' : 'eye') }
}

/** Vlog 頁面是在自己的捲動容器裡（不是 window） */
export function scrollVlogTop() {
    document.querySelector('[data-vlog-scroll]')?.scrollTo({ top: 0 })
}

/** 固定在 App 底部導覽列上方的位置 */
// 手機底部導覽列高 64px；iPad 直向的浮動分頁列約 100px（橫向沒有底部導覽，留同樣空間也不影響）
export const ABOVE_NAV = 'bottom-[calc(64px+env(safe-area-inset-bottom,0px))] md:bottom-[calc(100px+env(safe-area-inset-bottom,0px))]'

/** 組 HTML 字串時，跳脫使用者輸入的文字（行程名稱、景點名稱） */
export function escapeHtml(t: string) {
    return t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
}

export function vlogToast(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'success') {
    useNotificationStore().add(message, type, 2500)
}
