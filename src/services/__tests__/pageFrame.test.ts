import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { INNER_CSP, LOADER, LOADER_HASH, OUTER_CSP, innerDoc, outerDoc } from '../pageFrame'

describe('隔離框', () => {
    it('LOADER 改了，指紋要一起換', () => {
        expect(LOADER_HASH).toBe(createHash('sha256').update(LOADER).digest('base64'))
    })

    it('內層只放行 LOADER，不放行任何內嵌程式', () => {
        expect(INNER_CSP).not.toMatch(/script-src[^;]*unsafe-inline/)
        expect(innerDoc().match(/<script/g)).toHaveLength(1)
    })

    it('兩層都不能連網，外層不准裡面跳到別的網址', () => {
        for (const csp of [INNER_CSP, OUTER_CSP]) {
            expect(csp).toContain("default-src 'none'")
            expect(csp).not.toMatch(/https?:|\*|connect-src/)
        }
        expect(OUTER_CSP).toContain("frame-src 'none'")
    })

    it('內層的內容不會提早結束外層的 script', () => {
        expect(outerDoc().match(/<\/script>/g)).toHaveLength(1)
        expect(outerDoc()).not.toContain('allow-same-origin')
    })
})
