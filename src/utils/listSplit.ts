/**
 * 清單分成「我的」和「大家的」（純函式）。有其他人加入這趟才分：
 * - 我的：行前準備、行李…每個人一份，存在自己帳號底下（services/myLists.ts），旅伴看不到
 * - 大家的：共同準備（訂房、劃位、租車…）和共用物品，跟著行程同步
 * 分的時候不動行程裡原本的清單：還沒分的旅伴要從那裡拿自己的一份，所以只記下 seeds、不顯示。
 * 畫面用的清單是合起來的一份，我的帶著 mine；存檔時再拆開。
 */
import { taskOf } from '../data/countdownTasks'
import type { ChecklistCategory, ChecklistItem } from '../stores/types'
import { PRE_TRIP } from './preTrip'

export const SHARED_PREP = 'shared-prep'
export const SHARED_PREP_NAME = '共同準備'

/** lists：我的清單；handled：放過的內建任務；seeds：行程裡已經拿過來、不再顯示的分類 */
export interface MyLists { lists: ChecklistCategory[]; handled: string[]; seeds: string[] }

/** 全團辦一次就好的事；內建任務看 shared，自己打的看字 */
export function isSharedText(text: string): boolean {
    const task = taskOf(text)
    return task ? !!task.shared : /訂房|訂位|訂票|訂機票|預訂|預約|劃位|租車|周遊券|包車/.test(text) && !/確認信|截圖|駕照|護照|簽證|疫苗/.test(text)
}
export const isSharedList = (c: { id?: string; name: string; shared?: boolean }) => !!c.shared || c.id === SHARED_PREP || /共用|共同/.test(c.name)

const bare = ({ mine: _m, ...c }: ChecklistCategory): ChecklistCategory => c

/** 第一次分：挑出我的一份；prep 是要放進「共同準備」的。keepTicks：打過的勾留著（只有擁有者） */
export function splitLists(raw: ChecklistCategory[], handled: string[], keepTicks: boolean): { my: MyLists; prep: ChecklistItem[] } {
    const lists = raw.filter(c => !isSharedList(c)), prep: ChecklistItem[] = []
    const my = lists.map((c): ChecklistCategory => ({
        id: c.id, name: c.name, mine: true,
        items: c.items.filter(i => {
            const shared = c.id === PRE_TRIP && isSharedText(i.text)
            if (shared) prep.push({ ...i })
            return !shared
        }).map(({ owner: _o, ...i }) => ({ ...i, checked: keepTicks && i.checked })),
    }))
    return { my: { lists: my, handled: [...handled], seeds: lists.map(c => c.id) }, prep }
}

/** 行程裡的清單加上我的 → 畫面用的。hidden 是已經拿過來的，存檔時要放回去 */
export function joinLists(raw: ChecklistCategory[], my: MyLists): { lists: ChecklistCategory[]; hidden: ChecklistCategory[] } {
    const seeds = new Set(my.seeds), hidden = raw.filter(c => seeds.has(c.id) && !isSharedList(c))
    return { lists: [...my.lists.map(c => ({ ...c, mine: true as const })), ...raw.filter(c => !hidden.includes(c)).map(bare)], hidden }
}

/** 變回一份：複製行程、改回只在這台裝置、匯出時用。共同準備收回行前準備 */
export function flattenLists(lists: ChecklistCategory[]): ChecklistCategory[] {
    const out = lists.map(({ mine: _m, shared: _s, ...c }): ChecklistCategory => ({ ...c, items: [...c.items] }))
    const pre = out.find(c => c.id === PRE_TRIP), prep = out.find(c => c.id === SHARED_PREP)
    if (!pre || !prep) return out
    const ids = new Set(pre.items.map(i => i.id))
    pre.items.push(...prep.items.filter(i => !ids.has(i.id)))
    return out.filter(c => c !== prep)
}

/** 收到的內容整理成能用的樣子；不像清單就回 null */
export function cleanMyLists(raw: unknown): MyLists | null {
    const d = raw as Partial<MyLists> | null
    if (!d || typeof d !== 'object' || !Array.isArray(d.lists)) return null
    const words = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string')
    return { lists: d.lists.filter(c => c?.id && Array.isArray(c.items)).map(c => ({ ...c, mine: true as const })), handled: words(d.handled), seeds: words(d.seeds) }
}
