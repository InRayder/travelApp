import { describe, expect, it } from 'vitest'
import { BOOK_BLOCKS, BOOK_PAGE_LIMITS, BOOK_PAGE_SPEC, BOOK_ROOM, bookPageHeight, bookPagePrompt, readBookPage } from '../../../shared/bookPage'

const make = (blocks: unknown[], more = {}) => readBookPage({ name: '尋寶', title: '門司港尋寶', blocks, ...more })
const svg = (inner: string, open = '<svg viewBox="0 0 253 200">') => make([{ type: 'svg', height: 200, alt: '圖', svg: `${open}${inner}</svg>` }])

describe('口袋書：Claude 做的一頁', () => {
    it('聊天複製出來的整段都讀得懂；多的欄位不會留下來', () => {
        const r = readBookPage('好了！\n```json\n{"name":"尋寶","blocks":[{"type":"check","items":["貓"],"onclick":"x"}],"html":"<b>"}\n```\n可以再改')
        expect(r.page).toEqual({ format: 1, name: '尋寶', title: '', intro: '', blocks: [{ type: 'check', columns: 1, items: ['貓'] }] })
    })
    it('不合的會說哪裡要改', () => {
        expect(readBookPage('你好').problem).toContain('讀不懂')
        expect(readBookPage('').problem).toContain('還沒貼上')
        expect(make([{ type: 'html', html: '<b>' }]).problem).toContain('第 1 個區塊的 type 只能是')
        expect(make([{ type: 'constructor' }]).problem).toContain('type 只能是')
        expect(make([{ type: 'text', text: '好' }], { name: '這個名字實在是太長太長了吧' }).problem).toContain('name 有 13 個字，最多 10 個字')
        expect(make([{ type: 'table', head: ['a', 'b'], rows: [['1']] }]).problem).toContain('第 1 列')
        expect(make([{ type: 'say', items: [null] }]).problem).toContain('第 1 句的 local')
        expect(readBookPage({ format: 9, name: 'x', blocks: [] }).problem).toContain('更新 App')
    })
    it('放不下一頁就退回，說超過多少', () => {
        const lines = (count: number) => make([{ type: 'lines', count }, { type: 'draw', height: 180 }])
        expect(bookPageHeight(lines(5).page!)).toBeLessThanOrEqual(BOOK_ROOM.h)
        expect(lines(12).problem).toMatch(/一頁放不下：現在大約 \d+，最多 372/)
    })
    it('圖：寫完整才收，不能有程式、也不能連到外面', () => {
        const ok = svg('<defs><linearGradient id="a"/></defs><rect width="9" height="9" fill="url(#a)"/><!-- <b> --><text>A &amp; B</text>')
        expect(ok.page!.blocks[0]).toMatchObject({ svg: expect.stringContaining('xmlns="http://www.w3.org/2000/svg"') })
        for (const [inner, why] of [
            ['<g>', '沒有對到開頭'], ['<path d="M0 0"', '沒寫完整'], ['<rect x=1 />', '沒寫完整'], ['<rect x="1" x="2"/>', '重複的屬性'], ['<text>A & B</text>', '&amp;'],
            ['<script>1</script>', 'script'], ['<image href="https://a.test/x.png"/>', '外面'], ['<rect fill="url( \'http://a.test\')"/>', '外面'], ['<style>@import "x";</style>', '外面'],
        ]) expect(svg(inner).problem, inner).toContain(why)
        expect(svg('', '<svg width="9">').problem).toContain('viewBox')
        expect(svg('<g/>'.repeat(BOOK_PAGE_LIMITS.svg / 4)).problem).toContain('太大')
    })
    it('給 Claude 的格式每一種區塊都有寫；要改時附上現在的那一頁', () => {
        for (const t of BOOK_BLOCKS) expect(BOOK_PAGE_SPEC).toContain(`"type":"${t}"`)
        const { page } = make([{ type: 'text', text: '找貓' }])
        const text = bookPagePrompt('簡單一點', '九州\n第 1 天：門司港', page)
        expect(text).toContain('門司港')
        expect(text).toContain('找貓')
    })
})
