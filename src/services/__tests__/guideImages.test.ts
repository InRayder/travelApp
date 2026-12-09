import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { findGuideImages, queryVariants } from '../guideImages'
import { useTripStore } from '../../stores/trip'

const wiki = (title: string, src?: string) => ({ query: { pages: { 1: { index: 1, title, ...(src ? { thumbnail: { source: src } } : {}) } } } })
const commons = { query: { pages: { 9: { index: 1, title: 'File:Dazaifu.jpg', imageinfo: [{ thumburl: 'https://upload/commons.jpg', mime: 'image/jpeg', descriptionurl: 'https://commons/x' }] } } } }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
})

describe('攻略封面圖', () => {
    it('名稱拆成幾種查法', () => {
        expect(queryVariants('太宰府天滿宮（Dazaifu Tenmangu）', '福岡・太宰府')).toEqual(['太宰府天滿宮', 'Dazaifu Tenmangu', '太宰府天滿宮 福岡'])
    })

    it('先找維基百科，再用 Commons 補，結果快取', async () => {
        const fetchMock = vi.fn(async (url: string) => {
            const u = new URL(url)
            expect(u.searchParams.get('origin')).toBe('*')
            const body = u.hostname === 'commons.wikimedia.org' ? commons
                : u.hostname === 'zh.wikipedia.org' ? wiki('太宰府天滿宮', 'https://upload/zh.jpg')
                : wiki('x', 'https://upload/logo.svg')
            return { ok: true, json: async () => body } as Response
        })
        vi.stubGlobal('fetch', fetchMock)
        const list = await findGuideImages('太宰府天滿宮', { place: '太宰府', lang: 'ja' })
        expect(list[0]).toMatchObject({ url: 'https://upload/zh.jpg', credit: '維基百科：太宰府天滿宮' })
        expect(list.map(c => c.url)).toContain('https://upload/commons.jpg')
        expect(list.some(c => c.url.endsWith('.svg'))).toBe(false)
        const calls = fetchMock.mock.calls.length
        await findGuideImages('太宰府天滿宮', { place: '太宰府', lang: 'ja' })
        expect(fetchMock.mock.calls.length).toBe(calls)
        vi.unstubAllGlobals()
    })

    it('自動補圖只補沒有圖的攻略', () => {
        const store = useTripStore()
        store.attractionGuides = {
            A: { id: 'a', color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '' }, status: 'want_to_go' },
            B: { id: 'b', color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '' }, status: 'want_to_go', thumbnail_url: 'https://mine' },
        }
        store.setGuideImages({ A: { url: 'https://a', credit: 'c', page: 'p' }, B: { url: 'https://b', credit: 'c', page: 'p' } })
        expect(store.attractionGuides.A).toMatchObject({ thumbnail_url: 'https://a', thumbnail_credit: 'c' })
        expect(store.attractionGuides.B.thumbnail_url).toBe('https://mine')
    })
})
