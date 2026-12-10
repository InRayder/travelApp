import { describe, it, expect } from 'vitest'
import { resolveAiModel, DEFAULT_AI_MODEL, FAST_AI_MODEL } from '../aiModels'

describe('resolveAiModel', () => {
    it('空值用預設模型', () => {
        expect(resolveAiModel('')).toBe(DEFAULT_AI_MODEL)
        expect(resolveAiModel(undefined)).toBe(DEFAULT_AI_MODEL)
    })
    it('已下架的舊模型自動換成新的', () => {
        expect(resolveAiModel('gemini-2.5-flash')).toBe(DEFAULT_AI_MODEL)
        expect(resolveAiModel('gemini-2.5-flash-lite')).toBe(FAST_AI_MODEL)
        expect(resolveAiModel('models/gemini-2.5-pro')).toBe(DEFAULT_AI_MODEL)
    })
    it('其他模型照用', () => {
        expect(resolveAiModel('gemini-3.1-pro-preview')).toBe('gemini-3.1-pro-preview')
    })
})

describe('getAiErrorMessage：403 分原因', () => {
    const err = (code: number, status: string, message: string) => new Error(JSON.stringify({ error: { code, status, message } }))
    it('專案被拒、金鑰外流、金鑰無效各有說明', async () => {
        const { getAiErrorMessage } = await import('../aiModels')
        expect(getAiErrorMessage(err(403, 'PERMISSION_DENIED', 'Your project has been denied access.'))).toContain('專案')
        expect(getAiErrorMessage(err(403, 'PERMISSION_DENIED', 'Your API key was reported as leaked.'))).toContain('外流')
        expect(getAiErrorMessage(err(400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.'))).toContain('無效')
        expect(getAiErrorMessage(err(403, 'PERMISSION_DENIED', 'Other reason'))).toContain('Other reason')
        expect(getAiErrorMessage(err(403, 'PERMISSION_DENIED', 'Spend cap breached for project: projects/1'))).toContain('支出上限')
    })
})
