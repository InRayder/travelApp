/**
 * 清單分成「我的」和「大家的」以後，某個人看得到的清單：自己的在 users/{uid}/lists/{tripId}，大家的在行程底下。
 * 規則跟 App 的 src/utils/listSplit.ts 一樣；那個人還沒分的話就是行程裡的全部。
 */
const shared = (c) => c.shared === true || c.id === 'shared-prep' || /共用|共同/.test(String(c.name || ''))
export const myListsRef = (db, uid, tripId) => db.doc(`users/${uid}/lists/${tripId}`)

/** raw：行程裡的清單；my：自己那份文件的內容（沒有是 undefined）。我的帶 mine: true，排前面 */
export function visibleLists(raw, my) {
    if (!Array.isArray(my?.lists)) return raw
    const seeds = new Set(my.seeds || [])
    return [...my.lists.filter(c => c?.id).map(c => ({ ...c, mine: true })), ...raw.filter(c => !seeds.has(c.id) || shared(c))]
}
