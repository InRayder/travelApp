import type { InjectionKey } from 'vue'
import { inject } from 'vue'
import type { useConfirmModal } from '../../composables/useConfirmModal'

export type SettingsDialog = ReturnType<typeof useConfirmModal>

/** SettingsModal 提供給各分頁的共用確認/提示對話框 */
export const SETTINGS_DIALOG_KEY: InjectionKey<SettingsDialog> = Symbol('settings-dialog')

export function useSettingsDialog(): SettingsDialog {
    const dialog = inject(SETTINGS_DIALOG_KEY)
    if (!dialog) throw new Error('useSettingsDialog 必須在 SettingsModal 內使用')
    return dialog
}
