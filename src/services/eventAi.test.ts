import { describe, it, expect, vi } from 'vitest'

vi.mock('./geminiClient', async (importOriginal) => ({
    ...(await importOriginal<typeof import('./geminiClient')>()),
    generateJson: vi.fn()
}))
import { generateJson } from './geminiClient'
import { generateEventGuide, guideSchema, suggestEventTransport, transportSchema } from './eventAi'

const settings = { apiKey: 'k', model: 'm', customPrompt: '多走路' }

describe('eventAi', () => {
    it('generateEventGuide 透過 geminiClient 送出導覽 schema 並補齊預設值', async () => {
        vi.mocked(generateJson).mockResolvedValue({ desc: '介紹', link: 'https://x' })
        const guide = await generateEventGuide(settings, '太宰府', '福岡')
        const call = vi.mocked(generateJson).mock.calls[0][0]
        expect(call.config).toBe(settings)
        expect(call.schema).toBe(guideSchema)
        expect(call.prompt).toContain('"太宰府"')
        expect(call.prompt).toContain('User preferences: 多走路')
        expect(guide).toMatchObject({
            desc: '介紹', original_url: 'https://x', color: 'from-blue-500 to-cyan-500',
            location: { name: '福岡' }, status: 'want_to_go', tags: []
        })
    })

    it('suggestEventTransport 送出交通 schema 並原樣回傳結果', async () => {
        const result = { segments: [{ type: 'walk' as const }], reasoning: '近' }
        vi.mocked(generateJson).mockResolvedValue(result)
        const data = await suggestEventTransport(settings, { fromLocation: 'A', fromTime: '09:00', toLocation: 'B', toTime: '10:00' })
        const call = vi.mocked(generateJson).mock.calls[vi.mocked(generateJson).mock.calls.length - 1][0]
        expect(call.schema).toBe(transportSchema)
        expect(call.prompt).toContain('from "A" (09:00) to "B" (10:00) in Japan')
        await suggestEventTransport(settings, { fromLocation: 'A', fromTime: '09:00', toLocation: 'B', toTime: '10:00', place: 'Seoul, South Korea' })
        const calls = vi.mocked(generateJson).mock.calls
        expect(calls[calls.length - 1][0].prompt).toContain('in Seoul, South Korea')
        expect(data).toBe(result)
    })

    it('錯誤直接往外拋，由元件顯示', async () => {
        vi.mocked(generateJson).mockRejectedValue(new Error('配額不足'))
        await expect(generateEventGuide(settings, 'x')).rejects.toThrow('配額不足')
    })
})
