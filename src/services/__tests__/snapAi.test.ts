import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { readMenu, readReceipt, receiptToExpense, type ReceiptResult } from '../snapAi'
import { dataUrlToAiImage } from '../geminiClient'

const image = dataUrlToAiImage('data:image/jpeg;base64,AAAA')

describe('AI 拍拍', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('圖片以 inlineData 送出，帶 JSON schema、不帶搜尋', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ store: 'ローソン', storeZh: 'Lawson 便利商店', total: 1280, currency: 'jpy', category: 'food', date: '1/5', items: [{ name: 'おにぎり', nameZh: '飯糰', price: 180 }] }) })
        const r = await readReceipt(image, { config: { enableGoogleSearch: true }, country: '日本', currencyHint: 'JPY' })
        const payload = proxyGenerate.mock.calls[0][0]
        expect(payload.contents[0].parts[0]).toEqual({ inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } })
        expect(payload.config.responseMimeType).toBe('application/json')
        expect(payload.config.tools).toBeUndefined()
        expect(r).toMatchObject({ total: 1280, currency: 'JPY', date: '1/5' })
    })

    it('收據轉成記帳草稿：日期在行程內才用、幣別沒有就用預設、類別不認得改成美食', () => {
        const r: ReceiptResult = { store: 'ローソン', storeZh: 'Lawson 便利商店', total: 1280, currency: 'JPY', category: 'food', date: '1/5', items: [] }
        const ctx = { currencies: { JPY: {}, TWD: {} }, baseCurrency: 'JPY', categories: ['food', 'shop'], dayKeys: ['1/4', '1/5'], defaultDate: '1/4', travelers: ['我', '小美'], payer: '我' }
        const a = receiptToExpense(r, ctx)
        expect(a.currencyMissing).toBe(false)
        expect(a.expense).toMatchObject({ id: '', title: 'Lawson 便利商店（ローソン）', amount: 1280, currency: 'JPY', date: '1/5', payer: '我', involved: ['我', '小美'], splitMethod: 'average' })
        const b = receiptToExpense({ ...r, currency: 'KRW', category: 'weird', date: '3/1' }, ctx)
        expect(b.currencyMissing).toBe(true)
        expect(b.expense).toMatchObject({ currency: 'JPY', category: 'food', date: '1/4' })
    })

    it('菜單翻譯整理結果', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ kind: '菜單', summary: '拉麵店', items: [{ original: '豚骨ラーメン', zh: '豚骨拉麵', price: '¥980', tags: ['pork', '亂寫', 'spicy', 'pork'] }, { original: '水', zh: '水' }], tips: ['a', 'b', 'c', 'd'] }) })
        const m = await readMenu(image, { config: {}, languageName: '日語' })
        expect(m.items[0].zh).toBe('豚骨拉麵')
        expect(m.tips).toHaveLength(3)
        // 標籤：不認得的丟掉、不重複、沒給就是空的，順序固定
        expect(m.items.map(i => i.tags)).toEqual([['spicy', 'pork'], []])
        expect(proxyGenerate.mock.calls[0][0].config.responseSchema.properties.items.items.properties.tags.items.enum).toContain('alcohol')
    })
})
