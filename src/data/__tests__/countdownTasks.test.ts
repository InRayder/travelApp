import { describe, it, expect } from 'vitest'
import { tasksFor } from '../countdownTasks'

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
