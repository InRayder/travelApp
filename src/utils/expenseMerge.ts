import type { Expense } from '../stores/types'

/**
 * 同一筆帳兩個人都改過時怎麼合（純函式）。
 * base＝改之前的樣子，mine＝我改的，theirs＝旅伴已經存上去的。
 * 只有一邊改的欄位就用那一邊；兩邊改成不一樣的，先留旅伴的，我的放進 clash 讓使用者選，不偷偷蓋掉。
 */
type Doc = Record<string, any>
type Group = { keys: string[]; canon: (d: Doc) => unknown }

const positive = (o: Doc | undefined) => Object.entries(o || {}).filter(([, v]) => Number(v)).map(([k, v]) => [k, Number(v)]).sort()
/** 要一起看的欄位：金額和幣別、分給誰、誰付的和刷哪張卡 */
const GROUPS: Record<string, Group> = {
    money: { keys: ['amount', 'currency'], canon: d => [Number(d.amount), d.currency || 'JPY'] },
    // 打開表單會補上 0 元的人，不算改過
    split: { keys: ['splitMethod', 'involved', 'customShares', 'split'], canon: d => d.splitMethod === 'custom' ? ['custom', positive(d.customShares)] : ['average', [...(d.involved || [])].sort()] },
    payer: { keys: ['payer', 'card', 'cardBonus'], canon: d => [d.payer, d.card || '', !!d.cardBonus] },
}
const grouped = new Set(Object.values(GROUPS).flatMap(g => g.keys))
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export interface MergeResult<T> {
    doc: T
    /** 沒用上的我的修改；沒有衝突是 null */
    clash: Partial<Expense> | null
}

export function mergeExpense<T extends Doc>(base: Doc | undefined, mine: T, theirs: T): MergeResult<T> {
    const groups: Record<string, Group> = { ...GROUPS }
    for (const k of new Set([...Object.keys(base || {}), ...Object.keys(mine), ...Object.keys(theirs)])) {
        if (!grouped.has(k)) groups[k] = { keys: [k], canon: d => d[k] }
    }
    const out: Doc = {}, clash: Doc = {}
    const copy = (to: Doc, from: Doc, keys: string[]) => keys.forEach(k => { if (from[k] === undefined) delete to[k]; else to[k] = from[k] })
    const picked: Record<string, 'mine' | 'theirs' | 'clash'> = {}
    for (const [name, g] of Object.entries(groups)) {
        const m = g.canon(mine), t = g.canon(theirs), b = base && g.canon(base)
        const mineChanged = !base || !same(m, b), theirsChanged = !base || !same(t, b)
        picked[name] = same(m, t) || !mineChanged ? 'theirs' : theirsChanged && name !== '_o' ? 'clash' : 'mine'
    }
    // 一人改金額、一人改自訂分攤：合起來加不起來，就整組讓使用者選
    const sum = (from: Doc, amount: Doc) => from.splitMethod !== 'custom' || Math.abs(positive(from.customShares).reduce((n, [, v]) => n + (v as number), 0) - Number(amount.amount)) < 0.005
    const from = (p: string) => p === 'mine' ? mine : theirs
    if (picked.money === 'clash' || picked.split === 'clash' || !sum(from(picked.split), from(picked.money))) picked.money = picked.split = 'clash'
    for (const [name, g] of Object.entries(groups)) {
        copy(out, from(picked[name]), g.keys)
        // 我把這格清掉的記成 null，不然看不出來
        if (picked[name] === 'clash') g.keys.forEach(k => { clash[k] = mine[k] ?? null })
    }
    return { doc: out as T, clash: Object.keys(clash).length ? clash : null }
}
