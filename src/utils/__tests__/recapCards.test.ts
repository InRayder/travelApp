import { describe, it, expect } from 'vitest'
import { availableCards, wrapText, projectRoutes, cardFileName, visibleQuotes, CARD_THEMES, contrastRatio, clipChars, clipSentences, themeOf } from '../recapCards'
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
    it('範例行程：封面、數字、每天、愛店雷點、花費、小結、獎項、語錄（一人一張）', () => {
        expect(ids(availableCards(recap, EXAMPLE_RECAP_TEXT, { myUid: 'me' }))).toEqual(
            ['cover', 'stats', 'day-0', 'day-1', 'day-2', 'day-3', 'day-4', 'day-5', 'ratings', 'spend', 'summary', 'awards', 'quote-me'])
        const all = ids(availableCards(recap, EXAMPLE_RECAP_TEXT, { myUid: 'me', showOthers: true })).filter(i => i.startsWith('quote-'))
        expect(all.length).toBeGreaterThan(1)
    })

    it('QR Code 算好了才有那張，而且放最後；沒資料的行程不放', () => {
        const opts = { myUid: 'me', showOthers: true, qr: true }
        const all = ids(availableCards(recap, EXAMPLE_RECAP_TEXT, opts))
        expect(all[all.length - 1]).toBe('end')
        expect(all.filter(i => i === 'end')).toHaveLength(1)
        expect(availableCards({ ...recap, empty: true }, null, opts)).toEqual([])
    })

    it('沒有 AI 文字就沒有小結卡；只放自己的語錄、自己沒寫就沒有語錄卡', () => {
        const noAi = ids(availableCards(recap, null, { myUid: 'me' }))
        expect(noAi).not.toContain('summary')
        expect(noAi).not.toContain('awards')
        expect(ids(availableCards(recap, null, { myUid: 'nobody' })).some(i => i.startsWith('quote-'))).toBe(false)
        expect(ids(availableCards(recap, null, { myUid: 'nobody', showOthers: true })).some(i => i.startsWith('quote-'))).toBe(true)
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

    it('每種版型的文字、強調色對底色都達 WCAG AA（4.5:1），也不用純黑純白', () => {
        expect(CARD_THEMES.length).toBe(5)
        for (const t of CARD_THEMES.filter(x => !x.art)) { // 拼貼、鐵路自己畫，不用這組顏色寫字
            for (const c of [t.text, t.body, t.muted, t.accent]) expect(contrastRatio(c, t.bg), `${t.id} ${c}`).toBeGreaterThanOrEqual(4.5)
            expect(contrastRatio(t.body, t.surface), `${t.id} body/surface`).toBeGreaterThanOrEqual(4.5)
            expect(contrastRatio(t.onAccent, t.accent), `${t.id} onAccent`).toBeGreaterThanOrEqual(4.5)
            for (const c of [t.bg, t.text]) expect(['#FFFFFF', '#000000']).not.toContain(c.toUpperCase())
        }
        expect(themeOf('nope').id).toBe('collage')
        expect(themeOf('night').id).toBe('night')
    })

    it('字數上限：逐字截加刪節號、小結盡量截在句號', () => {
        expect(clipChars('一二三四五', 5)).toBe('一二三四五')
        expect(clipChars('一二三四五六', 5)).toBe('一二三四…')
        expect(clipSentences('第一句。第二句很長很長。', 8)).toBe('第一句。')
        expect(clipSentences('短。', 60)).toBe('短。')
    })
})
