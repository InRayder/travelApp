import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { generateText, generateJson, thinkingConfigFor, toAiError, Type } from '../geminiClient'
import { AiProxyError } from '../aiProxy'

describe('沒有自己的 API Key 時走 App 提供的 AI', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('把模型、內容、搜尋工具送給代理，不帶任何金鑰', async () => {
        proxyGenerate.mockResolvedValue({ text: ' 你好 ', model: 'gemini-3.8-flash', used: 1, limit: 50 })
        const text = await generateText({ config: { apiKey: '', model: 'gemini-3.8-flash', enableGoogleSearch: true }, prompt: 'hi', systemInstruction: 'sys' })
        expect(text).toBe('你好')
        const [payload] = proxyGenerate.mock.calls[0]
        expect(payload).toEqual({ model: 'gemini-3.8-flash', contents: 'hi', config: { systemInstruction: 'sys', tools: [{ googleSearch: {} }] } })
        expect(JSON.stringify(payload)).not.toContain('apiKey')
    })

    it('結構化輸出帶 schema', async () => {
        proxyGenerate.mockResolvedValue({ text: '{"a":1}', model: 'm', used: 1, limit: 50 })
        const data = await generateJson<{ a: number }>({ config: { enableGoogleSearch: false }, prompt: 'p', schema: { type: Type.OBJECT, properties: { a: { type: Type.INTEGER } } } })
        expect(data).toEqual({ a: 1 })
        expect(proxyGenerate.mock.calls[0][0].config.responseMimeType).toBe('application/json')
    })

    it('輸出被截斷（MAX_TOKENS）回報 truncated，讓排行程改用精簡版', async () => {
        const schema = { type: Type.OBJECT, properties: { a: { type: Type.INTEGER } } }
        proxyGenerate.mockResolvedValueOnce({ text: '{"events":[{"title":"屋', finishReason: 'MAX_TOKENS', model: 'm', used: 1, limit: 50 })
        await expect(generateJson({ config: {}, prompt: 'p', schema })).rejects.toMatchObject({ kind: 'truncated' })
        proxyGenerate.mockResolvedValueOnce({ text: '', blockReason: 'MAX_TOKENS', finishReason: 'MAX_TOKENS', model: 'm', used: 1, limit: 50 })
        await expect(generateJson({ config: {}, prompt: 'p', schema })).rejects.toMatchObject({ kind: 'truncated' })
        proxyGenerate.mockResolvedValueOnce({ text: '{"a":', model: 'm', used: 1, limit: 50 })
        await expect(generateJson({ config: {}, prompt: 'p', schema })).rejects.toMatchObject({ kind: 'parse' })
    })

    it('思考深度只送給 Gemini 3 系列', async () => {
        expect(thinkingConfigFor('gemini-3.8-flash', 'low')).toEqual({ thinkingConfig: { thinkingLevel: 'LOW' } })
        expect(thinkingConfigFor('gemini-2.5-flash', 'low')).toBeNull()
        expect(thinkingConfigFor('gemini-3.8-flash')).toBeNull()
        proxyGenerate.mockResolvedValue({ text: '{"a":1}', model: 'm', used: 1, limit: 50 })
        await generateJson({ config: { model: 'gemini-3.8-flash' }, prompt: 'p', schema: { type: Type.OBJECT }, thinkingLevel: 'low' })
        expect(proxyGenerate.mock.calls[0][0].config.thinkingConfig).toEqual({ thinkingLevel: 'LOW' })
    })

    it('空回應轉成 empty 錯誤', async () => {
        proxyGenerate.mockResolvedValue({ text: '', blockReason: 'SAFETY', model: 'm', used: 1, limit: 50 })
        await expect(generateText({ config: {}, prompt: 'p', useSearch: false })).rejects.toMatchObject({ kind: 'empty' })
    })

    it('伺服器錯誤轉成對應的 AiError', () => {
        expect(toAiError(new AiProxyError(429, 'quota', '今天的 AI 次數用完了')).kind).toBe('quota')
        expect(toAiError(new AiProxyError(403, 'no_access', '需要邀請碼')).kind).toBe('no_key')
        expect(toAiError(new AiProxyError(401, 'unauthenticated', '請先登入')).message).toBe('請先登入')
        expect(toAiError(new AiProxyError(504, 'timeout', '逾時')).kind).toBe('timeout')
    })
})
