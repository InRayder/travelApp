import { describe, it, expect } from 'vitest'
import { availableCards, wrapText, projectRoutes, cardFileName, visibleQuotes } from '../recapCards'
import { buildRecap } from '../recap'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { buildExampleDiary } from '../../data/exampleDiary'
import { EXAMPLE_RECAP_TEXT } from '../../data/exampleRecap'
import { createDefaultCurrencies } from '../../stores/tripCore/defaults'
import type { Day, Expense } from '../../stores/types'

const trip = EXAMPLE_TRIP as unknown as { title: string; startDate: string; days: Day[]; expenses: Expense[]; attractionGuides: any }
const days = trip.days.map((d, i) => ({ ...d, events: d.events.map((e, j) => ({ ...e, id: `e${i}_${j}` })) }))
const recap = buildRecap({
    title: trip.title, startDate: trip.startDate, days, expenses: trip.expenses, currencies: createDefaultCurrencies(),
    base: 'JPY', categories: [], people: 3, diaries: Object.values(buildExampleDiary(days)), guides: trip.attractionGuides,
})
const ids = (l: { id: string }[]) => l.map(s => s.id)

describe('回顧圖卡', () => {
    it('範例行程：封面、數字、每天、愛店雷點、花費、小結、語錄', () => {
        expect(ids(availableCards(recap, EXAMPLE_RECAP_TEXT, { myUid: 'me' }))).toEqual(
            ['cover', 'stats', 'day-0', 'day-1', 'day-2', 'day-3', 'day-4', 'ratings', 'spend', 'story', 'quotes'])
    })

    it('沒有 AI 文字就沒有小結卡；只放自己的語錄、自己沒寫就沒有語錄卡', () => {
        expect(ids(availableCards(recap, null, { myUid: 'me' }))).not.toContain('story')
        expect(ids(availableCards(recap, null, { myUid: 'nobody' }))).not.toContain('quotes')
        expect(ids(availableCards(recap, null, { myUid: 'nobody', showOthers: true }))).toContain('quotes')
        expect(visibleQuotes(recap, { myUid: 'me' }).every(q => q.uid === 'me')).toBe(true)
        expect(availableCards({ ...recap, empty: true }, null)).toEqual([])
    })

    it('換行：中文逐字、英文單字不拆、標點不放行首、超過行數加刪節號', () => {
        const m = (s: string) => s.length * 10
        expect(wrapText('一二三四五六七', 30, m)).toEqual(['一二三', '四五六', '七'])
        expect(wrapText('我愛 LaLaport 福岡', 80, m)).toEqual(['我愛', 'LaLaport', '福岡'])
        expect(wrapText('一二三。四', 30, m)).toEqual(['一二三。', '四'])
        expect(wrapText('一二三四五六七', 30, m, 2)).toEqual(['一二三', '四五…'])
        expect(wrapText('甲\n乙', 100, m)).toEqual(['甲', '乙'])
    })

    it('路線縮進框裡、保持比例；沒有座標的天是空的', () => {
        const r = projectRoutes([[{ lat: 0, lng: 0 }, { lat: 0, lng: 2 }], [], [{ lat: 1, lng: 1 }]], { x: 0, y: 0, w: 200, h: 100 })
        expect(r[0].map(p => [Math.round(p.x), Math.round(p.y)])).toEqual([[0, 100], [200, 100]])
        expect(r[1]).toEqual([])
        expect(r[2][0].x).toBeCloseTo(100)
        expect(r[2][0].y).toBeCloseTo(0)
    })

    it('檔名只用英數字', () => {
        expect(cardFileName(0, { id: 'cover', kind: 'cover', label: '封面' })).toBe('easytrip-01-cover.png')
        expect(cardFileName(11, { id: 'day-3', kind: 'day', label: 'Day 4', day: 3 })).toBe('easytrip-12-day-3.png')
    })
})
