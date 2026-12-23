import { beforeEach, describe, expect, it, vi } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})
import { findPasses, guessFares } from '../passAi'
import { groundings } from '../grounding'
import { groundingOf } from '../../../shared/grounding.js'
import type { PassLeg } from '../../utils/passCalc'

const legs: PassLeg[] = [
    { key: 'a:0', dayIndex: 0, type: 'express', route: '博多 → 由布院', label: 'JR九州', company: 'JR九州', fare: 6130, fareAi: false },
    { key: 'b:0', dayIndex: 1, type: 'public', route: '博多 → 天神', label: '地鐵', company: '地鐵', fare: 0, fareAi: false },
]
const ctx = { config: {}, place: '福岡', dates: ['2027-01-04', '2027-01-05'], people: 3, currency: 'JPY' }
beforeEach(() => { proxyGenerate.mockReset(); for (const k of Object.keys(groundings)) delete groundings[k] })

describe('AI 找票券、補票價', () => {
    it('整理候選：編號換回交通段、壞資料丟掉，搜尋建議記在 pass-find', async () => {
        const grounding = { sources: [{ url: 'https://x.jp', title: 'x.jp' }], suggestions: '<div>建議</div>' }
        proxyGenerate.mockResolvedValue({ text: '```json\n' + JSON.stringify({ passes: [
            { name: '北九州周遊券', price: 15000, currency: 'jpy', days: 3, flexible: false, covers: 'JR九州', conditions: '', official: 'http://not-https.jp', source: 'https://blog.example/pass', legs: [0, 0, 9] },
            { name: '免費券', price: 0, days: 1, legs: [1] },
            { name: '怪幣別', price: 640, currency: '日圓', days: 0, official: 'https://subway.city.fukuoka.lg.jp/', source: 'https://subway.city.fukuoka.lg.jp/', legs: '1' },
        ] }) + '\n```', model: 'm', used: 1, limit: 50, grounding })
        const got = await findPasses(legs, ctx)
        expect(got).toHaveLength(2)
        expect(got[0]).toMatchObject({ price: 15000, currency: 'JPY', days: 3, source: '', reference: 'https://blog.example/pass', coverKeys: ['a:0'] })
        expect(got[1]).toMatchObject({ currency: 'JPY', days: 1, source: 'https://subway.city.fukuoka.lg.jp/', coverKeys: [] })
        expect(got[1].reference).toBeUndefined()
        expect(groundings['pass-find']).toEqual(grounding)
        const req = proxyGenerate.mock.calls[0][0]
        expect(req.config.tools).toEqual([{ googleSearch: {} }])
        expect(req.config.thinkingConfig).toEqual({ thinkingLevel: 'LOW' })
        expect(req.contents).toContain('2027-01-04：博多 → 由布院（JR九州），單買 6130 JPY')
    })

    it('補票價只收大於 0 的；重問失敗時不留舊的搜尋建議', async () => {
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ fares: [{ leg: 0, fare: 6130.4, note: '含特急' }, { leg: 1, fare: 0, note: '' }] }), model: 'm', used: 1, limit: 50, grounding: { sources: [], suggestions: 'x' } })
        expect(await guessFares(legs, ctx)).toEqual([{ key: 'a:0', fare: 6130, note: '含特急' }])
        expect(groundings['pass-fares']).toBeTruthy()
        proxyGenerate.mockRejectedValueOnce(new Error('boom'))
        await expect(guessFares(legs, ctx)).rejects.toThrow()
        expect(groundings['pass-fares']).toBeUndefined()
    })
})

it('模型不支援調思考程度（400）時，改用預設再問一次', async () => {
    const { AiProxyError } = await import('../aiProxy')
    proxyGenerate.mockRejectedValueOnce(new AiProxyError(400, 'bad_request', 'thinking level not supported'))
    proxyGenerate.mockResolvedValueOnce({ text: '{"fares":[]}', model: 'm', used: 1, limit: 50 })
    expect(await guessFares(legs, ctx)).toEqual([])
    expect(proxyGenerate.mock.calls[1][0].config.thinkingConfig).toBeUndefined()
})

describe('groundingOf', () => {
    it('只收 https、去重複；沒用到搜尋回傳 null', () => {
        expect(groundingOf({ candidates: [{}] })).toBeNull()
        expect(groundingOf({ candidates: [{ groundingMetadata: {
            groundingChunks: [{ web: { uri: 'https://a.jp', title: 'A' } }, { web: { uri: 'https://a.jp' } }, { web: { uri: 'javascript:alert(1)' } }, {}],
            searchEntryPoint: { renderedContent: '<b>s</b>' },
        } }] })).toEqual({ sources: [{ url: 'https://a.jp', title: 'A' }], suggestions: '<b>s</b>' })
    })
})
