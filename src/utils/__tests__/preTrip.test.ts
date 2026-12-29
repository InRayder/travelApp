import { describe, expect, it } from 'vitest'
import { TODAY_NOW, tidyPreTrip, todayItems, todayLabel } from '../preTrip'
import { mergeOne } from '../tripMerge'
import type { ChecklistItem } from '../../stores/types'

const item = (id: string, text: string, o: Partial<ChecklistItem> = {}): ChecklistItem => ({ id, text, checked: false, ...o })
const tidy = (items: ChecklistItem[], dest = 'jp', handled: string[] = [], booked = false) => tidyPreTrip({ items, handled }, dest, booked)!
const due = (days: number, dest: string) => todayItems(tidy([], dest).items, days).map(i => i.id.replace('task-', ''))

describe('整理行前準備', () => {
    it('內建的放進清單；已經有的補標籤、不多一條；自己加的不動', () => {
        const { items } = tidy([item('1', '檢查護照有效期', { checked: true }), item('2', '跟公司請假')])
        expect(items[0]).toEqual({ id: '1', text: '檢查護照有效期', checked: true, today: 60 })
        expect(items[1]).toEqual(item('2', '跟公司請假'))
        expect(items.filter(i => i.text.includes('護照'))).toHaveLength(1)
        expect(items.find(i => i.id === 'task-sim')?.today).toBe(14)
    })
    it('以前留下的重複項目合成一條，有一條勾過就算完成，誰帶和連結留著', () => {
        const { items } = tidy([item('1', '購買旅遊保險'), item('2', '買旅遊保險', { checked: true, owner: 'a', link: 'https://a.tw' })])
        expect(items.filter(i => i.text.includes('旅遊保險'))).toEqual([{ id: '1', text: '購買旅遊保險', checked: true, owner: 'a', link: 'https://a.tw', today: 30 }])
    })
    it('整理過就不用再改；刪掉的、拿掉標籤的不會回來', () => {
        const first = tidy([])
        expect(tidyPreTrip(first, 'jp')).toBeNull()
        const items = first.items.filter(i => i.id !== 'task-sim').map(({ today: _t, ...i }) => i)
        expect(tidyPreTrip({ items, handled: first.handled }, 'jp')).toBeNull()
    })
    it('不改到傳進來的資料', () => {
        const old = [item('1', '檢查護照有效期'), item('2', '檢查護照有效期（6 個月以上）', { checked: true })], copy = JSON.stringify(old)
        tidy(old)
        expect(JSON.stringify(old)).toBe(copy)
    })
    it('換目的地：別國限定的收起來（勾過的留著），換回來再出現', () => {
        const jp = tidy([])
        jp.items.find(i => i.id === 'task-tax-refund')!.checked = true
        const kr = tidyPreTrip(jp, 'kr')!, ids = kr.items.map(i => i.id)
        expect(ids).toContain('task-kr-etas')
        expect(ids).toContain('task-tax-refund')
        expect(ids).not.toContain('task-vjw')
        expect(tidyPreTrip(kr, 'jp')!.items.map(i => i.id)).toContain('task-vjw')
    })
    it('住宿和機票都訂好，「訂好機票與住宿」自動打勾', () => {
        expect(tidy([], 'jp', [], true).items.find(i => i.id === 'task-booking')?.checked).toBe(true)
        expect(tidy([]).items.find(i => i.id === 'task-booking')?.checked).toBe(false)
    })
    it('兩支手機同時整理，合起來不會多一條', () => {
        const base = [item('1', '檢查護照有效期')], a = tidy(base).items, b = tidy(base).items
        const doc = (items: ChecklistItem[]) => ({ id: 'pre-trip', name: '行前準備', items })
        expect(mergeOne('checklists/pre-trip', doc(base), doc(a), doc(b)).doc.items).toHaveLength(a.length)
    })
})

describe('今天頁現在要列的', () => {
    it('照離出發幾天出現，日本、韓國限定的分開', () => {
        expect(due(90, 'jp')).toEqual([])
        expect(due(27, 'jp')).toContain('rail')
        expect(due(27, 'jp')).not.toContain('sim')
        expect(due(8, 'jp')).not.toContain('tax-refund')
        expect(due(7, 'jp')).toContain('tax-refund')
        expect(due(1, 'kr')[0]).toBe('checkin')
        expect(due(1, 'kr')).toContain('kr-etas')
        expect(due(1, 'kr')).not.toContain('vjw')
    })
    it('沒勾的在前面，「現在就放」多久都列，沒標籤的不列', () => {
        const list = [item('a', '甲', { today: 60, checked: true }), item('b', '乙', { today: TODAY_NOW }), item('c', '丙'), item('d', '丁', { today: 30 })]
        expect(todayItems(list, 20).map(i => i.id)).toEqual(['d', 'b', 'a'])
        expect(todayItems(list, 200).map(i => i.id)).toEqual(['b'])
    })
    it('標籤的字', () => {
        expect(todayLabel(item('a', '甲'), 10)).toBe('放到今天頁')
        expect(todayLabel(item('a', '甲', { today: 7 }), 10)).toBe('今天頁・7 天前出現')
        expect(todayLabel(item('a', '甲', { today: 14 }), 10)).toBe('今天頁顯示中')
    })
})
