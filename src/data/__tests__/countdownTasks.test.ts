import { describe, it, expect } from 'vitest'
import { COUNTDOWN_TASKS, taskOf } from '../countdownTasks'
import { createDefaultChecklists } from '../../stores/tripCore/defaults'
import { buildTemplate } from '../checklistTemplates'
import { EXAMPLE_TRIP } from '../exampleTrip'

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
        expect(taskOf('檢查護照有效期')?.id).toBe('passport')
        expect(taskOf('購買旅遊保險')?.id).toBe('insurance')
        expect(taskOf('開通信用卡海外交易、提款卡跨國提款')).toBeUndefined()
        expect(taskOf('自己加的')).toBeUndefined()
    })
})
