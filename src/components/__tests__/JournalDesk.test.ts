// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
vi.stubGlobal('CSS', { escape: (s: string) => s })

import { JournalDesk } from '../journal/desk'
import { newBook, text, type JournalBook } from '../../utils/journal'
import type { Day } from '../../stores/types'

const trip = { title: '九州', startDate: '2027-01-04', days: [{ events: [] }, { events: [] }] as unknown as Day[] }
let desk: JournalDesk, saved: JournalBook[]
beforeEach(() => {
    localStorage.clear()
    saved = []
    const host = document.createElement('div')
    document.body.append(host)
    desk = new JournalDesk(host, newBook('t', trip), 1, { fileUrl: () => 'data:,', save: b => saved.push(JSON.parse(JSON.stringify(b))), blocked: () => false })
})
afterEach(() => { desk.destroy(); document.body.replaceChildren() })
const words = () => desk.page.items.map(i => (i.t === 'text' ? i.text : i.t))
const onPaper = () => [...document.querySelectorAll('.jn-page > .jn-it')].map(e => e.textContent)

describe('手札編輯', () => {
    it('加東西、復原、重做，每次都會存', () => {
        desk.add(text('一'))
        desk.add(text('二'))
        expect(words()).toEqual(['一', '二'])
        expect(saved).toHaveLength(2)
        desk.undo()
        expect(words()).toEqual(['一'])
        desk.redo()
        expect(onPaper()).toEqual(['一', '二'])
        expect(saved[saved.length - 1].pages[1].items).toHaveLength(2)
    })
    it('打字途中不會每個字都變成一步復原', () => {
        desk.add(text('一'))
        for (const t of ['一二', '一二三']) desk.patch({ text: t }, true)
        desk.commit()
        desk.undo()
        expect(words()).toEqual(['一'])
    })
    it('調整圖層：資料和畫面順序一起換，只有那一樣會跳', () => {
        const a = desk.add(text('一'))
        desk.add(text('二'))
        document.querySelectorAll('.jn-hit').forEach(e => e.classList.remove('jn-hit'))
        desk.pick(a.id)
        desk.raise('top')
        expect(words()).toEqual(['二', '一'])
        expect(onPaper()).toEqual(['二', '一'])
        expect([...document.querySelectorAll('.jn-pop')].map(e => e.textContent)).toEqual(['一'])
    })
    it('印章預設蓋一次就收起來；連續蓋要另外開', () => {
        const stamp = { t: 'stamp' as const, file: 'f', name: '塔', ink: '#000' }
        desk.arm(stamp)
        desk.add(stamp, [100, 100])
        expect(desk.ui.arm).toBeNull()
        desk.ui.stampAlways = true
        desk.arm(stamp)
        desk.add(stamp, [200, 200])
        expect(desk.ui.arm).not.toBeNull()
        expect(words()).toEqual(['stamp', 'stamp'])
    })
    it('加頁插在目前這頁後面，封面不能刪、不能移', () => {
        desk.addPage()
        expect(desk.pages.map(p => p.name)).toEqual(['封面', '1/4', '1/4（續）', '1/5'])
        expect(desk.ui.cur).toBe(2)
        desk.movePage(1)
        expect(desk.pages.map(p => p.name)).toEqual(['封面', '1/4', '1/5', '1/4（續）'])
        desk.removePage()
        expect(desk.pages).toHaveLength(3)
        desk.undo()
        expect(desk.pages).toHaveLength(4)
        desk.turn(0)
        desk.removePage()
        desk.movePage(1)
        expect(desk.pages[0].cover).toBe(true)
        expect(desk.pages).toHaveLength(4)
    })
    it('翻頁不算一步復原；翻頁前沒存的字會先存', () => {
        desk.add(text('一'))
        desk.patch({ text: '改了' }, true)
        desk.turn(2)
        expect(saved[saved.length - 1].pages[1].items[0]).toMatchObject({ text: '改了' })
        expect(desk.ui.sel).toBe('')
        desk.undo()
        expect(desk.pages[1].items[0]).toMatchObject({ text: '一' })
    })
    it('補上的日子照日期排', () => {
        const day = (date: string) => ({ id: date, name: date, paper: 'dot', date, items: [] })
        desk.insertPages([day('2027-01-03'), day('2027-01-06')])
        expect(desk.pages.map(p => p.date)).toEqual([undefined, '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'])
    })
})
