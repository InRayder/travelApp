// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderAiMarkdown } from '../aiMarkdown'

const dom = (text: string) => {
    const el = document.createElement('div')
    el.innerHTML = renderAiMarkdown(text)
    return el
}

describe('AI 回覆的 markdown', () => {
    it('圖片只顯示說明文字，不會載入外部網址', () => {
        for (const text of [
            '![地圖](https://example.com/a.png?d=x)',
            '![地圖][m]\n\n[m]: https://example.com/a.png',
            '[![地圖](https://example.com/a.png)](https://example.com/)',
        ]) {
            const el = dom(text)
            expect(el.querySelector('img')).toBeNull()
            expect(el.textContent).toContain('（圖片：地圖）')
        }
        expect(dom('![](https://example.com/a.png)').textContent).toContain('（圖片）')
    })
    it('圖片說明和回覆裡的 HTML 都只當文字', () => {
        const el = dom('![<img src=x onerror=1>](https://example.com/a.png) <img src=x onerror=1>')
        expect(el.querySelector('img')).toBeNull()
        expect(el.innerHTML).not.toContain('example.com')
    })
    it('粗體、清單、連結照常', () => {
        const el = dom('**重點**\n\n- 一\n- 二\n\n[官網](https://example.com/)')
        expect(el.querySelector('strong')?.textContent).toBe('重點')
        expect(el.querySelectorAll('li')).toHaveLength(2)
        expect(el.querySelector('a')?.getAttribute('href')).toBe('https://example.com/')
    })
})
