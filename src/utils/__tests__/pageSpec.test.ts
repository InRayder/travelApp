import { describe, expect, it } from 'vitest'
import { newPagePrompt, PAGE_COLORS, PAGE_LIMITS, PAGE_SPEC, pageProblem, pageWarnings, readManifest, unwrapPage } from '../../../shared/pageSpec'

const page = (manifest: string, body = '<p>嗨</p>') => `<!doctype html><html><head><title>備用名稱</title><script type="application/json" id="easy-trip">${manifest}</script></head><body>${body}</body></html>`

describe('我的頁面的規格', () => {
    it('從聊天複製的內容裡拿出網頁', () => {
        expect(unwrapPage('做好了！\n```html\n<!doctype html><p>嗨</p>\n```\n有問題再說')).toBe('<!doctype html><p>嗨</p>')
        expect(unwrapPage('這是你的頁面：\n<!DOCTYPE html><html><p>嗨</p></html>\n喜歡嗎')).toBe('<!DOCTYPE html><html><p>嗨</p></html>')
    })
    it('讀頁面說明；沒寫、寫壞、寫了不認得的都有預設', () => {
        expect(readManifest(page(`{"format":1,"name":"踩點集章","icon":"stamp","color":"${PAGE_COLORS[2]}","needs":["been","trip","bank"]}`)))
            .toEqual({ name: '踩點集章', desc: '', icon: 'stamp', color: PAGE_COLORS[2], needs: ['trip', 'been'] })
        expect(readManifest(page('{壞掉'))).toMatchObject({ name: '備用名稱', icon: 'star', needs: [] })
        expect(readManifest(page('{"name":"一二三四五六七八九十一二三四五","icon":"<img>","color":"url(x)"}'))).toMatchObject({ name: '一二三四五六七八九十一二', icon: 'star', color: PAGE_COLORS[0] })
    })
    it('擋掉不能用的', () => {
        expect(pageProblem(page('{"format":1}'))).toBe('')
        expect(pageProblem('幫我做一頁')).toContain('不是網頁')
        expect(pageProblem(page('{}', 'x'.repeat(PAGE_LIMITS.bytes)))).toContain('太大')
        expect(pageProblem(page('{"format":2}'))).toContain('更新 App')
        expect(pageProblem(page('{}', '<link rel="preconnect" href="https://a.example">'))).toContain('連到別的網站')
    })
    it('提醒不會動的地方，規格寫的做法不會被提醒', () => {
        expect(pageWarnings(page('{}', '<script>ET.get("trip");ET.save({});const url="https://a.example"</script><a href="https://a.example">看</a>'))).toEqual([])
        expect(pageWarnings(page('{}', '<script src="https://cdn.example/x.js"></script><script>fetch("/a");localStorage.x=1;alert(1)</script><img src="https://a.example/x.png">'))).toHaveLength(5)
        expect(pageWarnings('<p>嗨</p>')).toHaveLength(1)
    })
    it('給 Claude 的說明帶著願望和規格', () => {
        expect(newPagePrompt(' 藥妝比價 ')).toContain('我想做的頁面：藥妝比價\n')
        expect(PAGE_SPEC).toContain('ET.save')
    })
})
