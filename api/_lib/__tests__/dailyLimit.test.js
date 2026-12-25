import { describe, it, expect, vi } from 'vitest'

vi.mock('firebase-admin/firestore', () => ({ FieldValue: { increment: (n) => n } }))
const { overLimit, DAILY_LIMITS } = await import('../dailyLimit.js')

describe('每人每日上限', () => {
    it('到上限才擋，各人、各功能分開算', async () => {
        const writes = []
        const ref = { get: async () => ({ data: () => ({ link: { ann: DAILY_LIMITS.link, ben: 3 } }) }), set: async (d) => { writes.push(d) } }
        const db = { doc: () => ref }
        expect(await overLimit(db, 'ann', 'link')).toBe(true)
        expect(writes).toEqual([])
        expect(await overLimit(db, 'ben', 'link')).toBe(false)
        expect(await overLimit(db, 'ann', 'tabelog')).toBe(false)
        expect(writes).toEqual([{ link: { ben: 1 } }, { tabelog: { ann: 1 } }])
    })
    it('資料庫連不上時先放行', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        expect(await overLimit({ doc: () => ({ get: async () => { throw new Error('x') } }) }, 'ann', 'link')).toBe(false)
    })
})
