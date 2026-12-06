import { describe, it, expect } from 'vitest'
import { splitTrip, mergeTrip, diffDocs, reconcile, hashAll, ordersOf, MAX_INLINE_IMAGE_CHARS, type TripSnapshot } from './cloudDocs'

const snap = (): TripSnapshot => ({
    title: '福岡',
    startDate: '2026-09-10',
    settings: { currency: 'JPY', timeFormat: '24h' },
    travelers: ['我', '小美'],
    currencies: { JPY: { name: '日圓', symbol: '¥', rate: 0.21 } },
    backups: [],
    days: [
        { dateStr: '9/10 (Thu)', events: [{ id: 'e1', title: '拉麵', location: '', category: 'food', time: '19:00', cost: 1200, notes: undefined }] },
        { dateStr: '9/11 (Fri)', events: [] }
    ],
    expenses: [
        { id: 'x1', title: '晚餐', amount: 100, currency: 'JPY', category: 'food', date: '2026-09-10', payer: '我', split: ['我'] },
        { id: 'x2', title: '車票', amount: 50, currency: 'JPY', category: 'transport', date: '2026-09-10', payer: '小美', split: [] }
    ],
    attractionGuides: { '太宰府': { id: 'g1', color: '', icon: '', desc: 'd', tags: [], highlights: [], tips: '', location: { name: 'x', coordinates: [1, 2] }, status: 'want_to_go' } },
    checklists: [{ id: 'c1', name: '行前', items: [{ id: 'i1', text: '護照', checked: false }] }],
    passes: [{ id: 'p1', name: 'JR', imageUrl: 'data:small' }]
})

describe('splitTrip / mergeTrip', () => {
    it('拆開再合併會得到原本的行程（去掉 undefined）', () => {
        const s = snap()
        const docs = splitTrip(s, {}, 1000)
        expect(Object.keys(docs).sort()).toEqual([
            'checklists/c1', 'days/d000', 'days/d001', 'expenses/x1', 'expenses/x2', 'guides/g1', 'passes/p1', 'trip'
        ])
        const back = mergeTrip(docs)!
        expect(back).toEqual(JSON.parse(JSON.stringify(s)))
    })

    it('既有項目沿用雲端排序值，新項目接在後面', () => {
        const first = splitTrip(snap(), {}, 1000)
        const s = snap()
        s.expenses.unshift({ ...s.expenses[0], id: 'x0' })
        const second = splitTrip(s, ordersOf(first), 5000)
        expect(second['expenses/x1']._o).toBe(first['expenses/x1']._o)
        expect(mergeTrip(second)!.expenses.map(e => e.id)).toEqual(['x1', 'x2', 'x0'])
    })

    it('太大的票券圖片不上傳', () => {
        const s = snap()
        s.passes[0].imageUrl = 'x'.repeat(MAX_INLINE_IMAGE_CHARS + 1)
        expect(splitTrip(s)['passes/p1'].imageUrl).toBe('')
    })

    it('沒有主文件時回傳 null', () => {
        expect(mergeTrip({})).toBeNull()
    })
})

describe('diffDocs', () => {
    it('只寫有變的文件、刪掉本機已移除的文件，忽略成員等雲端欄位', () => {
        const docs = splitTrip(snap(), {}, 1)
        const synced = hashAll({ ...docs, trip: { ...docs.trip, members: { u: { role: 'owner' } } } })
        const s = snap()
        s.expenses = s.expenses.filter(e => e.id !== 'x2')
        s.days[1].events.push({ id: 'e2', title: '新', location: '', category: 'fun', time: '10:00', cost: 0 })
        const { set, del } = diffDocs(synced, splitTrip(s, ordersOf(docs), 1))
        expect(set).toEqual(['days/d001'])
        expect(del).toEqual(['expenses/x2'])
    })
})

describe('reconcile', () => {
    it('本機沒改的用雲端版，本機改過還沒上傳的保留本機版', () => {
        const base = splitTrip(snap(), {}, 1)
        const synced = hashAll(base)
        const local = { ...base, 'expenses/x1': { ...base['expenses/x1'], amount: 999 } }
        const remote = { ...base, 'expenses/x2': { ...base['expenses/x2'], amount: 7 }, 'expenses/x3': { ...base['expenses/x2'], id: 'x3', _o: 9 } }
        const { docs, dirty } = reconcile(remote, local, synced)
        expect(dirty).toBe(true)
        expect(docs['expenses/x1'].amount).toBe(999)
        expect(docs['expenses/x2'].amount).toBe(7)
        expect(docs['expenses/x3']).toBeTruthy()
    })

    it('雲端刪掉、本機沒改的會跟著刪除；本機刪掉的維持刪除', () => {
        const base = splitTrip(snap(), {}, 1)
        const synced = hashAll(base)
        const remote = { ...base }
        delete remote['expenses/x1']
        const local = { ...base }
        delete local['checklists/c1']
        const { docs } = reconcile(remote, local, synced)
        expect(docs['expenses/x1']).toBeUndefined()
        expect(docs['checklists/c1']).toBeUndefined()
        expect(docs['expenses/x2']).toBeTruthy()
    })
})
