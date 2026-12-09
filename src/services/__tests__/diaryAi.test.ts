import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...a: unknown[]) => proxyGenerate(...a) }
})

import { diaryPrompt, normalizeDrafts, suggestDiary } from '../diaryAi'

describe('一分鐘日記：AI 幫我寫一句', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('prompt 帶上今天的地方、讚雷、心情和已經寫的開頭', () => {
        const p = diaryPrompt({
            place: '福岡', dateStr: '1/5（二）', mood: 'great', text: '梅枝餅好好吃',
            stops: [{ id: 'a', time: '10:00', title: '太宰府天滿宮' }, { id: 'b', time: '13:00', title: '一蘭' }],
            ratings: { a: 'up', b: 'down' },
        })
        expect(p).toContain('10:00 太宰府天滿宮（喜歡）')
        expect(p).toContain('13:00 一蘭（踩雷）')
        expect(p).toContain('超開心')
        expect(p).toContain('梅枝餅好好吃')
    })

    it('草稿去重、去掉引號、最多三則、限制字數', () => {
        expect(normalizeDrafts({ drafts: ['「天滿宮的梅花開了」', '天滿宮的梅花開了', ' 屋台 好暖 ', 'x'.repeat(300), '多的'] }))
            .toEqual(['天滿宮的梅花開了', '屋台 好暖', 'x'.repeat(200)])
        expect(normalizeDrafts(null)).toEqual([])
    })

    it('有照片時連同照片一起送，不開 Google 搜尋', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ drafts: ['湯布院的霧好美'] }) })
        const r = await suggestDiary({ stops: [], ratings: {}, photo: 'data:image/jpeg;base64,AAAA' }, { config: { enableGoogleSearch: true } })
        expect(r).toEqual(['湯布院的霧好美'])
        const req = proxyGenerate.mock.calls[0][0]
        expect(JSON.stringify(req.contents)).toContain('image/jpeg')
        expect(req.config.tools).toBeUndefined()
    })
})
