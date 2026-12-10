import { describe, it, expect, beforeEach } from 'vitest'
import { WIZARD_DRAFT_KEY, WIZARD_DRAFT_TTL_MS, clearWizardDraft, loadWizardDraft, saveWizardDraft } from '../wizardDraft'

describe('AI 排行程草稿', () => {
    beforeEach(() => localStorage.clear())

    it('存了讀得回來，清掉就沒了', () => {
        saveWizardDraft({ step: 6, title: '福岡' }, 1000)
        expect(loadWizardDraft(2000)).toEqual({ v: 1, savedAt: 1000, data: { step: 6, title: '福岡' } })
        clearWizardDraft()
        expect(loadWizardDraft()).toBeNull()
    })

    it('過期或壞掉的草稿當作沒有，並清掉', () => {
        saveWizardDraft({ step: 1 }, 0)
        expect(loadWizardDraft(WIZARD_DRAFT_TTL_MS + 1)).toBeNull()
        expect(localStorage.getItem(WIZARD_DRAFT_KEY)).toBeNull()
        localStorage.setItem(WIZARD_DRAFT_KEY, '{壞掉')
        expect(loadWizardDraft()).toBeNull()
        expect(localStorage.getItem(WIZARD_DRAFT_KEY)).toBeNull()
    })
})
