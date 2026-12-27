import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
// @ts-expect-error jsdom 沒有附型別
import { JSDOM } from 'jsdom'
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

    it('頁面做不出 link、meta 和小框，其他標籤照常', () => {
        const w = new JSDOM('<meta charset="utf-8"><body></body>', { runScripts: 'outside-only' }).window
        w.eval(LOADER)
        const made = w.eval(`(()=>{
            RegExp.prototype.exec=()=>null;String.prototype.replace=function(){return String(this)}
            const b=document.body,X='http://www.w3.org/1999/xhtml'
            b.innerHTML='<p id="a">x</p><LINK rel=a><svg><linearGradient></linearGradient></svg><link-card></link-card>'
            b.insertAdjacentHTML('beforeend','<iframe srcdoc="x"></iframe>')
            b.append(document.createElement('Link'),document.createElementNS(X,'h:meta'),document.createElement('button'))
            document.write('<link>')
            return [document.querySelectorAll('link,meta,iframe').length,document.querySelectorAll('#a,linearGradient,link-card,button').length]
        })()`)
        expect([...made]).toEqual([0, 4])
    })

    it('Trusted Types 只准 LOADER 的那一組規則', () => {
        expect(INNER_CSP).toMatch(/require-trusted-types-for 'script'; trusted-types default$/)
    })
})
