import { describe, expect, it } from 'vitest'
import { escapeHtml } from '../escapeHtml'

describe('escapeHtml', () => {
    it('標籤和引號都變成純文字', () => {
        expect(escapeHtml(`<b title="a">'&'</b>`)).toBe('&lt;b title=&quot;a&quot;&gt;&#39;&amp;&#39;&lt;/b&gt;')
    })
    it('沒有值時是空字串', () => {
        expect(escapeHtml(undefined)).toBe('')
        expect(escapeHtml(null)).toBe('')
    })
})
