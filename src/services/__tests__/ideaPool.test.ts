import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { nextTick } from 'vue'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { addComment, deleteComment, ideaPool, poolVisible, rankPool, setPick, startIdeaPool, tallyOf } from '../ideaPool'
import { normalizePoolPlan, planFromPool } from '../poolPlanner'
import { useTripListStore } from '../../stores/tripList'
import { syncState } from '../cloudSync'
import type { Guide } from '../../stores/types'

const guide = (id: string): Guide => ({ id, color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: id }, status: 'want_to_go' })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    proxyGenerate.mockReset()
})

describe('想去池', () => {
    it('沒有旅伴時不顯示投票留言；有成員或有資料後一直顯示', async () => {
        const list = useTripListStore()
        list.loadIndex()
        startIdeaPool()
        await nextTick()
        const first = ideaPool.tripId
        expect(poolVisible.value).toBe(false)

        // 雲端行程有第二位成員 → 顯示，成員離開後也不消失
        ideaPool.cloud = true
        syncState.tripId = first
        syncState.members = [{ uid: 'a' }, { uid: 'b' }] as typeof syncState.members
        await nextTick()
        expect(poolVisible.value).toBe(true)
        syncState.members = [{ uid: 'a' }] as typeof syncState.members
        await nextTick()
        expect(poolVisible.value).toBe(true)
        syncState.members = []
        syncState.tripId = null

        // 別的本機行程：沒人沒資料就不顯示；有留言就顯示
        list.createTrip('別趟')
        await nextTick()
        expect(poolVisible.value).toBe(false)
        await addComment('g1', '好', '我')
        expect(poolVisible.value).toBe(true)

        // 切回第一趟：記得出現過
        list.setActiveTrip(first)
        await nextTick()
        expect(poolVisible.value).toBe(true)
    })

    it('本機行程：投票、留言存在裝置上，換行程後各自分開', async () => {
        const list = useTripListStore()
        list.loadIndex()
        startIdeaPool()
        await nextTick()
        await setPick('g1', 'must')
        await setPick('g2', 'love')
        await addComment('g1', '  一定要去！ ', '我')
        expect(tallyOf('g1')).toMatchObject({ must: 1, love: 0, mine: 'must', comments: 1 })
        expect(tallyOf('g1').voters[0].name).toBe('我')
        await setPick('g2', null)
        expect(tallyOf('g2').love).toBe(0)

        const other = list.createTrip('別趟')
        await nextTick()
        expect(ideaPool.tripId).toBe(other)
        expect(tallyOf('g1').must).toBe(0)

        list.setActiveTrip(list.trips[0].id)
        await nextTick()
        expect(tallyOf('g1').must).toBe(1)
        expect(ideaPool.comments[0].text).toBe('一定要去！')
        await deleteComment(ideaPool.comments[0].id)
        expect(tallyOf('g1').comments).toBe(0)
    })

    it('排序：想去的人多的在前，一樣多看誰不想去、誰最想去', () => {
        ideaPool.myId = 'u1'
        ideaPool.votes = { u1: { b: 'love', c: 'must' }, u2: { b: 'love' } }
        ideaPool.comments = []
        const items = ['a', 'b', 'c'].map(k => ({ key: k, guide: guide(k) }))
        expect(rankPool(items).map(i => i.key)).toEqual(['b', 'c', 'a'])
        ideaPool.votes = { u1: { a: 'love', b: 'love', c: 'must' }, u2: { b: 'no' } }
        expect(rankPool(items).map(i => i.key)).toEqual(['c', 'a', 'b'])
    })

    it('AI 排程結果：過濾重複、超出天數、壞時間，沒提到的列為沒排進去', () => {
        const cands = ['A', 'B', 'C'].map(k => ({ key: k, guide: guide(k), love: 0, must: 0 }))
        const plan = normalizePoolPlan({
            placements: [
                { id: 1, dayIndex: 1, time: '9:30', category: 'food', reason: '順路' },
                { id: 1, dayIndex: 0, time: '10:00', category: 'fun', reason: '重複' },
                { id: 0, dayIndex: 5, time: '10:00', category: 'fun', reason: '超出' },
            ],
            skipped: [],
        }, cands, 2)
        expect(plan.placements).toEqual([{ key: 'B', dayIndex: 1, time: '09:30', category: 'food', reason: '順路' }])
        expect(plan.skipped.map(s => s.key)).toEqual(['A', 'C'])
    })

    it('送給 AI 的候選包含票數', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ placements: [{ id: 0, dayIndex: 0, time: '14:00', category: 'fun', reason: 'r' }], skipped: [] }) })
        const r = await planFromPool({
            config: { enableGoogleSearch: false }, place: '福岡・日本',
            days: [{ dateStr: '1/4 (Mon)', events: [{ title: '屋台', time: '19:00', location: '中洲', category: 'food', cost: 0 }] }],
            candidates: [{ key: '太宰府', guide: guide('太宰府'), love: 2, must: 1 }],
        })
        const prompt = proxyGenerate.mock.calls[0][0].contents as string
        expect(prompt).toContain('太宰府（太宰府）最想去 1 票、想去 2 票')
        expect(prompt).toContain('19:00 屋台')
        expect(r.placements[0]).toMatchObject({ key: '太宰府', time: '14:00' })
    })

    it('經驗回流：有偏好摘要才附上', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ placements: [], skipped: [] }) })
        const base = { config: { enableGoogleSearch: false }, place: '福岡・日本', days: [{ dateStr: '1/4 (Mon)', events: [] }], candidates: [{ key: '太宰府', guide: guide('太宰府'), love: 0, must: 0 }] }
        await planFromPool({ ...base, history: '踩雷過，不要再排：○○食堂' } as any)
        await planFromPool(base as any)
        expect(proxyGenerate.mock.calls[0][0].contents).toContain('踩雷過，不要再排：○○食堂')
        expect(proxyGenerate.mock.calls[1][0].contents).not.toContain('過去的旅行經驗')
    })
})
