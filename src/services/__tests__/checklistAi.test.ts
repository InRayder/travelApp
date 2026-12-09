import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...a: unknown[]) => proxyGenerate(...a) }
})

import { checklistPrompt, normalizeAiItems, stopsOf, suggestChecklist } from '../checklistAi'
import type { TemplateCtx } from '../../data/checklistTemplates'

const ctx: TemplateCtx = { dest: 'jp', season: 'winter', days: 5, people: 3, kids: false, elders: true, drive: true, onsen: true, flight: true, beach: false }

describe('智慧清單：AI 再補充', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('prompt 帶上季節、人、活動、景點與已有的項目', () => {
        const p = checklistPrompt({ place: '福岡・日本', ctx, stops: ['由布院', '糸島'], existing: ['護照'] })
        expect(p).toContain('冬')
        expect(p).toContain('帶長輩')
        expect(p).toContain('自駕')
        expect(p).toContain('由布院、糸島')
        expect(p).toContain('護照')
    })

    it('去掉已有的、重複的，分類不對就歸到行前準備', () => {
        const r = normalizeAiItems({ items: [
            { text: '護照', category: '證件與錢', why: '' },
            { text: '防滑鞋', category: '衣物', why: '冬天由布院結冰' },
            { text: '防 滑鞋', category: '衣物', why: '' },
            { text: '預約夫婦岩停車', category: '亂填', why: '' },
        ] }, ['護照'])
        expect(r).toEqual([
            { text: '防滑鞋', category: '衣物', why: '冬天由布院結冰' },
            { text: '預約夫婦岩停車', category: '行前準備', why: undefined },
        ])
    })

    it('景點清單不含交通與航班；不開 Google 搜尋', async () => {
        expect(stopsOf([{ events: [{ title: '博多', category: 'fun' }, { title: 'JR', category: 'transport' }, { title: 'IT720', category: 'flight' }, { title: '博多', category: 'fun' }] }])).toEqual(['博多'])
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ items: [{ text: '暖暖包多帶', category: '衣物', why: '冬天' }] }) })
        const r = await suggestChecklist({ place: '福岡', ctx, stops: [], existing: [] }, { config: { enableGoogleSearch: true } })
        expect(r[0].text).toBe('暖暖包多帶')
        expect(proxyGenerate.mock.calls[0][0].config.tools).toBeUndefined()
    })
})
