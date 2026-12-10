import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...a: unknown[]) => proxyGenerate(...a) }
})

import { recapPrompt, normalizeRecapText, writeRecapText, RECAP_LIMITS } from '../recapAi'
import { buildRecap, type RecapInput } from '../../utils/recap'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { EXAMPLE_RECAP_TEXT } from '../../data/exampleRecap'
import { buildExampleDiary } from '../../data/exampleDiary'
import { createDefaultCurrencies } from '../../stores/tripCore/defaults'
import type { Day, Expense } from '../../stores/types'

const trip = EXAMPLE_TRIP as unknown as { title: string; startDate: string; days: Day[]; expenses: Expense[]; attractionGuides: RecapInput['guides'] }
const days = trip.days.map((d, i) => ({ ...d, events: d.events.map((e, j) => ({ ...e, id: `e${i}_${j}` })) }))
const recap = buildRecap({
    title: trip.title, startDate: trip.startDate, days, expenses: trip.expenses, currencies: createDefaultCurrencies(),
    base: 'JPY', categories: [], people: 3, diaries: Object.values(buildExampleDiary(days)), guides: trip.attractionGuides,
})
const input = { recap, travelers: ['我', '小美', '阿凱'], place: '福岡', money: (n: number) => `¥${Math.round(n)}` }

describe('旅程回顧：AI 文字', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('prompt 帶上每天的地方、讚雷、日記、花費和旅伴，要剛好幾句', () => {
        const p = recapPrompt(input)
        expect(p).toContain('Day 1（1/4 (Mon)）')
        expect(p).toContain('一蘭拉麵 總本店（我、阿凱喜歡）')
        expect(p).toContain('阿凱（超開心）：「屋台的明太子玉子燒必點')
        expect(p).toContain('整趟花費 ¥')
        expect(p).toContain('旅伴：我、小美、阿凱')
        expect(p).toContain('剛好 5 句')
        expect(p).not.toContain('diary-ramen')
    })

    it('整理 AI 回答：每天剛好一句、獎項只給旅伴且一人一個、限制長度', () => {
        const out = normalizeRecapText({
            title: '「' + 'x'.repeat(50) + '」', summary: ' 好 玩 ', days: ['a', 'b', 'c'],
            awards: [{ name: '小美', award: '浪漫', reason: '雪' }, { name: '小美', award: '重複', reason: '' }, { name: '路人', award: '亂入', reason: '' }, { name: '阿凱', award: '', reason: '' }],
        }, 2, ['我', '小美', '阿凱'])
        expect(out.title).toHaveLength(RECAP_LIMITS.title)
        expect(out.summary).toBe('好 玩')
        expect(out.days).toEqual(['a', 'b'])
        expect(out.awards).toEqual([{ name: '小美', award: '浪漫', reason: '雪' }])
        expect(normalizeRecapText(null, 3, []).days).toEqual(['', '', ''])
    })

    it('呼叫一次 AI，不開 Google 搜尋；什麼都沒寫出來就報錯', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ title: '冬天的九州', summary: '很好吃', days: ['a'], awards: [] }) })
        const r = await writeRecapText(input, { config: { enableGoogleSearch: true } })
        expect(r.title).toBe('冬天的九州')
        expect(r.days).toHaveLength(5)
        expect(proxyGenerate).toHaveBeenCalledTimes(1)
        expect(proxyGenerate.mock.calls[0][0].config.tools).toBeUndefined()
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ title: '', summary: '', days: [], awards: [] }) })
        await expect(writeRecapText(input, { config: null })).rejects.toThrow('沒寫出來')
    })

    it('範例回顧文字對得上範例行程：天數、旅伴、長度', () => {
        expect(EXAMPLE_RECAP_TEXT.days).toHaveLength(recap.days.length)
        const names = (EXAMPLE_TRIP.travelers || [])
        EXAMPLE_RECAP_TEXT.awards.forEach(a => expect(names).toContain(a.name))
        expect(normalizeRecapText(EXAMPLE_RECAP_TEXT, recap.days.length, names)).toEqual({
            title: EXAMPLE_RECAP_TEXT.title, summary: EXAMPLE_RECAP_TEXT.summary, days: EXAMPLE_RECAP_TEXT.days, awards: EXAMPLE_RECAP_TEXT.awards,
        })
    })
})
