/**
 * 一筆支出每個人要負擔多少。App 的結算（src/utils/settlementUtil.ts）和 LINE 阿琵共用，算出來才會一樣。
 */
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }

/**
 * 加起來一定等於總金額。
 * 舊資料或匯入的檔案沒寫分給誰、或分攤加起來不夠時，差額算付款人自己的；
 * 不然付款人會多出一筆沒有人欠他的錢，別人的還款就會轉錯人。
 */
export function sharesOf(e) {
    const amount = num(e.amount)
    const custom = Object.entries(e.customShares || {}).map(([p, v]) => [p, num(v)]).filter(([, v]) => v !== 0)
    if (e.splitMethod !== 'average' && custom.length) {
        const out = Object.fromEntries(custom)
        out[e.payer] = (out[e.payer] || 0) + amount - custom.reduce((s, [, v]) => s + v, 0)
        return out
    }
    const named = e.involved?.length ? e.involved : e.splitMethod !== 'custom' && e.split?.length ? e.split : [e.payer]
    const people = [...new Set(named)]
    return Object.fromEntries(people.map(p => [p, amount / people.length]))
}

/** rate 是「1 日圓換多少」，兩邊都除回日圓再換 */
export const convertMoney = (amount, from, to, currencies) => (amount / (currencies?.[from]?.rate || 1)) * (currencies?.[to]?.rate || 1)
