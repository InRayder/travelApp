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
