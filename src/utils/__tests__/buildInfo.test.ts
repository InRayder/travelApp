import { describe, it, expect } from 'vitest'
import { previewLabel } from '../buildInfo'

describe('預覽版標記', () => {
    it('正式版沒有標記', () => {
        expect(previewLabel({ preview: false, branch: 'main', sha: 'abc1234' })).toBe('')
    })
    it('預覽版顯示分支（去掉 claude/ 與時間戳）與 commit', () => {
        expect(previewLabel({ preview: true, branch: 'claude/share-inbox-1796839917', sha: '3c917cb' })).toBe('測試版 · share-inbox · 3c917cb')
        expect(previewLabel({ preview: true, branch: '', sha: '' })).toBe('測試版')
    })
})
