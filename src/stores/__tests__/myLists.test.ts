// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTripStore } from '../trip'
import { useTripListStore } from '../tripList'
import { saveHooks } from '../tripCore/saveHooks'
import type { MyLists } from '../../utils/listSplit'
import { effectScope } from 'vue'
import { usePreTrip } from '../../composables/usePreTrip'

const item = (id: string, text: string, checked = false) => ({ id, text, checked })
const saved: Record<string, MyLists> = {}
const old = { ...saveHooks }

function open(edit = true) {
    const store = useTripStore(), list = useTripListStore()
    store.initBlankTrip('t1', '九州')
    list.trips = [{ id: 't1', title: '九州', cloud: true, role: edit ? 'owner' : 'member', canEdit: edit, canExpense: true }] as unknown as typeof list.trips
    list.activeTripId = 't1'
    store.checklists = [
        { id: 'pre-trip', name: '行前準備', items: [item('a', '檢查護照有效期', true), item('b', '訂好機票與住宿', true)] },
        { id: 'share', name: '共用物品（誰帶）', items: [item('f', '延長線')] },
    ]
    return store
}

describe('store：我的清單', () => {
    beforeEach(() => {
        localStorage.clear()
        setActivePinia(createPinia())
        for (const k of Object.keys(saved)) delete saved[k]
        saveHooks.saveMine = (id, doc) => { saved[id] = JSON.parse(JSON.stringify(doc)) }
        saveHooks.readMine = id => saved[id] || null
    })
    afterEach(() => { Object.assign(saveHooks, old) })

    it('分開後，勾我的不會改到行程裡的；共同準備和原本的都還在行程裡', () => {
        const store = open()
        store.splitMyLists(true)
        expect(store.checklists.map(c => [c.id, !!c.mine])).toEqual([['pre-trip', true], ['share', false], ['shared-prep', false]])
        const before = JSON.stringify(store.toSnapshot().checklists)
        store.toggleChecklistItem('pre-trip', 'a')
        store.addChecklistItem('pre-trip', '買胃藥')
        expect(JSON.stringify(store.toSnapshot().checklists)).toBe(before)
        expect(before).not.toContain('mine')
        expect(store.toSnapshot().checklists.map(c => c.id).sort()).toEqual(['pre-trip', 'share', 'shared-prep'])
        expect(saved.t1.lists[0].items.map(i => [i.text, i.checked])).toEqual([['檢查護照有效期', false], ['買胃藥', false]])
        store.toggleChecklistItem('shared-prep', 'b')
        expect(store.toSnapshot().checklists.find(c => c.id === 'shared-prep')!.items[0].checked).toBe(false)
    })
    it('旅伴改了行程、重新打開：我的都還在', () => {
        const store = open()
        store.splitMyLists(true)
        store.addChecklistItem('pre-trip', '買胃藥')
        const snap = JSON.parse(JSON.stringify(store.toSnapshot()))
        snap.checklists.find((c: { id: string }) => c.id === 'share').items.push(item('g', '摺疊傘'))
        store.applySnapshot(snap)
        const look = () => store.checklists.map(c => c.items.map(i => i.text))
        expect(look()).toEqual([['檢查護照有效期', '買胃藥'], ['延長線', '摺疊傘'], ['訂好機票與住宿']])
        store.loadData('t1')
        expect(look()).toEqual([['檢查護照有效期', '買胃藥'], ['延長線', '摺疊傘'], ['訂好機票與住宿']])
    })
    it('第二個人分的時候，共同準備不會再多一份', () => {
        const store = open()
        store.splitMyLists(true)
        const raw = JSON.parse(JSON.stringify(store.toSnapshot()))
        delete saved.t1
        store.putLists([], null)
        store.applySnapshot(raw)
        store.splitMyLists(false)
        expect(store.checklists.map(c => c.id)).toEqual(['pre-trip', 'share', 'shared-prep'])
        expect(store.checklists[0].items).toEqual([item('a', '檢查護照有效期', false)])
        expect(store.checklists[2].items).toHaveLength(1)
    })
    it('只能看的旅伴：改得了自己的，改不了大家的', () => {
        const store = open(false)
        store.splitMyLists(false)
        store.toggleChecklistItem('pre-trip', 'a')
        store.toggleChecklistItem('share', 'f')
        expect(store.checklists.find(c => c.id === 'pre-trip')!.items[0].checked).toBe(true)
        expect(store.checklists.find(c => c.id === 'share')!.items[0].checked).toBe(false)
        expect(store.addShoppingItems([{ text: '眼藥水' }])).toBe(1)
        expect(saved.t1.lists.map(c => c.name)).toEqual(['行前準備', '購物清單'])
        expect(store.settings.sharedPrep).toBeUndefined()
    })
    it('搬到另一份、智慧清單自動分好', () => {
        const store = open()
        store.splitMyLists(true)
        expect(store.moveChecklistItem('pre-trip', 'a')).toBe('shared-prep')
        expect(store.moveChecklistItem('share', 'f')).not.toBe('share')
        expect(store.checklists.find(c => c.name === '共用物品（誰帶）' && c.mine)!.items[0].text).toBe('延長線')
        expect(store.addChecklistTemplate([{ id: 'pre-trip', name: '行前準備', items: ['申請國際駕照', '租車加保全險、確認 ETC 卡'] }, { name: '衣物', items: ['好走的鞋'] }, { name: '共用物品（誰帶）', items: ['轉接頭'] }])).toBe(4)
        const where = (t: string) => store.checklists.find(c => c.items.some(i => i.text === t))!
        expect([where('申請國際駕照').mine, where('租車加保全險、確認 ETC 卡').id, where('好走的鞋').mine, where('轉接頭').mine]).toEqual([true, 'shared-prep', true, undefined])
    })
    it('出發前自動放的任務也分兩邊，刪掉的不會跑回來', async () => {
        const store = open(), start = new Date(Date.now() + 5 * 86400000)
        store.startDate = start.toISOString().slice(0, 10)
        store.days = [{ dateStr: '', events: [] }]
        store.splitMyLists(true)
        const scope = effectScope(), { items } = scope.run(() => usePreTrip())!
        await Promise.resolve()
        const texts = (id: string) => store.checklists.find(c => c.id === id)!.items.map(i => i.text)
        expect(texts('pre-trip')).toContain('買網卡或 eSIM')
        expect(texts('pre-trip')).not.toContain('確認餐廳、門票的預約時間')
        expect(texts('shared-prep')).toContain('確認餐廳、門票的預約時間')
        const sim = store.checklists[0].items.find(i => i.text === '買網卡或 eSIM')!
        store.deleteChecklistItem('pre-trip', sim.id)
        await Promise.resolve()
        expect(texts('pre-trip')).not.toContain('買網卡或 eSIM')
        expect(new Set(items.value.map(i => i.list))).toEqual(new Set(['pre-trip', 'shared-prep']))
        scope.stop()
    })
})
