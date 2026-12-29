import { describe, it, expect } from 'vitest'
import { COUNTDOWN_TASKS, samePreTripTask, tasksFor } from '../countdownTasks'
import { createDefaultChecklists } from '../../stores/tripCore/defaults'
import { buildTemplate } from '../checklistTemplates'
import { EXAMPLE_TRIP } from '../exampleTrip'

describe('出發倒數任務', () => {
    it('D-27 去日本：一個月內的事，日本限定的也有，最急的在前', () => {
        const tasks = tasksFor(27, 'jp')
        const ids = tasks.map(t => t.id)
        expect(ids).toContain('rail')
        expect(ids).not.toContain('sim')
        expect(tasks.map(t => t.from)).toEqual([...tasks.map(t => t.from)].sort((a, b) => a - b))
    })
    it('D-1 全部都會出現，韓國不會出現 Visit Japan Web', () => {
        const ids = tasksFor(1, 'kr').map(t => t.id)
        expect(ids[0]).toBe('checkin')
        expect(ids).toContain('kr-etas')
        expect(ids).not.toContain('vjw')
        expect(ids).not.toContain('tax-refund')
    })
    it('日本出發前 7 天才提醒退稅新制', () => {
        expect(tasksFor(8, 'jp').map(t => t.id)).not.toContain('tax-refund')
        expect(tasksFor(7, 'jp').map(t => t.id)).toContain('tax-refund')
    })
    it('還很久（D-90）沒有任務', () => {
        expect(tasksFor(90, 'jp')).toEqual([])
    })
})

describe('同一件事的不同寫法', () => {
    // 預設清單、智慧清單改了字，這裡會失敗：記得一起改 COUNTDOWN_TASKS 的 same
    it('same 裡的每一句都真的出現在預設清單、智慧清單或範例', () => {
        const ctx = { season: 'winter' as const, days: 6, people: 2, kids: false, elders: false, drive: true, onsen: false, flight: true, beach: false }
        const known = new Set([
            ...createDefaultChecklists().flatMap(c => c.items.map(i => i.text)),
            ...['jp', 'kr'].flatMap(dest => buildTemplate({ ...ctx, dest }).map(i => i.text)),
            ...(EXAMPLE_TRIP.checklists || []).flatMap(c => c.items.map(i => i.text)),
        ])
        expect(COUNTDOWN_TASKS.flatMap(t => t.same || []).filter(t => !known.has(t))).toEqual([])
    })
    it('不同的事不會混在一起', () => {
        expect(samePreTripTask('檢查護照有效期', '檢查護照有效期（6 個月以上）')).toBe(true)
        expect(samePreTripTask('檢查護照有效期', '買旅遊保險')).toBe(false)
        expect(samePreTripTask('開通信用卡海外交易、提款卡跨國提款', '換外幣、開通海外刷卡與提款')).toBe(false)
    })
})
