import type { MyLists } from '../../utils/listSplit'

/**
 * 行程存檔後的掛勾：雲端同步（services/cloudSync.ts）和我的清單（services/myLists.ts）在這裡登記，
 * 讓 trip store 不需要直接依賴 Firebase。
 */
export const saveHooks: {
    afterSave: ((tripId: string) => void) | null
    readMine: ((tripId: string) => MyLists | null) | null
    saveMine: ((tripId: string, doc: MyLists) => void) | null
} = {
    afterSave: null,
    readMine: null,
    saveMine: null
}
