/**
 * 行程存檔後的掛勾：雲端同步（services/cloudSync.ts）在這裡登記，
 * 讓 trip store 不需要直接依賴 Firebase。
 */
export const saveHooks: { afterSave: ((tripId: string) => void) | null } = {
    afterSave: null
}
