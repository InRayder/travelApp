import { describe, expect, it } from 'vitest'
import { EXAMPLE_PAGES } from '../examplePages'
import { pageProblem, pageWarnings, readManifest } from '../../../shared/pageSpec'

describe('範例頁面', () => {
    it.each(EXAMPLE_PAGES)('$name 符合規格，名稱和圖示跟頁面裡寫的一樣', async p => {
        const html = await p.code(), m = readManifest(html)
        expect(pageProblem(html)).toBe('')
        expect(pageWarnings(html)).toEqual([])
        expect(m).toMatchObject({ name: p.name, desc: p.desc, icon: p.icon, color: p.color })
        expect(m.needs).toEqual(expect.arrayContaining(p.allow))
        expect(html).not.toMatch(/\son[a-z]+="/)
    })
})
