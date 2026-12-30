import { describe, expect, it } from 'vitest'
import type { ChecklistCategory } from '../../stores/types'
import { cleanMyLists, flattenLists, isSharedText, joinLists, splitLists } from '../listSplit'

const item = (id: string, text: string, checked = false, more = {}) => ({ id, text, checked, ...more })
const RAW = (): ChecklistCategory[] => [
    { id: 'pre-trip', name: '行前準備', items: [item('a', '檢查護照有效期', true), item('b', '訂好機票與住宿', true), item('c', '劃位：由布院之森'), item('d', '存好訂房確認信')] },
    { id: 'bag', name: '冬季行李', items: [item('e', '發熱衣', true)] },
    { id: 'share', name: '共用物品（誰帶）', items: [item('f', '延長線', true, { owner: 'x' })] },
]

describe('清單分成我的和大家的', () => {
    it('全團辦一次的才算大家的', () => {
        for (const t of ['訂好機票與住宿', '預訂機票與住宿', '確認餐廳、門票的預約時間', '劃位：由布院之森', '租車加保全險、確認 ETC 卡']) expect(isSharedText(t), t).toBe(true)
        for (const t of ['檢查護照有效期', '買網卡或 eSIM', '下載離線地圖、存好訂房確認信', '航班線上報到、選位', '申請國際駕照', '電子機票／訂房確認（截圖存手機）']) expect(isSharedText(t), t).toBe(false)
    })
    it('擁有者的勾留著，旅伴從沒勾開始；行程裡原本的不動', () => {
        const raw = RAW(), owner = splitLists(raw, ['sim'], true), mate = splitLists(raw, ['sim'], false)
        expect(raw).toEqual(RAW())
        expect(owner.my.lists.map(c => [c.id, c.mine, c.items.map(i => [i.id, i.checked])])).toEqual([['pre-trip', true, [['a', true], ['d', false]]], ['bag', true, [['e', true]]]])
        expect(mate.my.lists.flatMap(c => c.items).some(i => i.checked)).toBe(false)
        expect(owner.my).toMatchObject({ handled: ['sim'], seeds: ['pre-trip', 'bag'] })
        // 共同準備的勾留著：那是全團的進度
        expect(mate.prep.map(i => [i.id, i.checked])).toEqual([['b', true], ['c', false]])
    })
    it('合起來看：拿過來的不重複顯示，之後才多出來的分類看得到', () => {
        const raw = [...RAW(), { id: 'new', name: '舊版 App 加的', items: [] }], { my } = splitLists(RAW(), [], true)
        const { lists, hidden } = joinLists(raw, my)
        expect(lists.map(c => [c.id, !!c.mine])).toEqual([['pre-trip', true], ['bag', true], ['share', false], ['new', false]])
        expect(hidden.map(c => c.id)).toEqual(['pre-trip', 'bag'])
    })
    it('變回一份：共同準備收回行前準備，沒有留下記號', () => {
        const one = flattenLists([{ id: 'pre-trip', name: '行前準備', mine: true, items: [item('a', '護照')] }, { id: 'shared-prep', name: '共同準備', shared: true, items: [item('b', '訂房', true)] }])
        expect(one).toEqual([{ id: 'pre-trip', name: '行前準備', items: [item('a', '護照'), item('b', '訂房', true)] }])
    })
    it('壞掉的內容不用', () => {
        for (const v of [null, 1, {}, { lists: 'x' }]) expect(cleanMyLists(v)).toBeNull()
        expect(cleanMyLists({ lists: [null, { id: 'a', name: 'A', items: [] }], handled: [1, 'sim'] })).toEqual({ lists: [{ id: 'a', name: 'A', items: [], mine: true }], handled: ['sim'], seeds: [] })
    })
})
