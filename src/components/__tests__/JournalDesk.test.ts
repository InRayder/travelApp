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
    it('圈起來的一次換色、複製、排整齊、刪掉，各算一步復原', () => {
        const a = desk.add(text('一'), [100, 200]), b = desk.add(text('二'), [300, 400])
        desk.selectGroup([a.id, b.id])
        desk.colorGroup('#2B6CB0')
        expect(desk.page.items.map(i => i.t === 'text' && i.color)).toEqual(['#2B6CB0', '#2B6CB0'])
        desk.copyGroup()
        expect(words()).toEqual(['一', '二', '一', '二'])
        desk.alignGroup('middle')
        expect(new Set(desk.grouped.map(i => i.y)).size).toBe(1)
        desk.removeGroup()
        expect(words()).toEqual(['一', '二'])
        desk.undo()
        expect(words()).toHaveLength(4)
        expect(desk.ui.group).toEqual([])
    })
    it('換工具、翻頁就不再圈著', () => {
        const a = desk.add(text('一'))
        desk.selectGroup([a.id])
        desk.setTool('text')
        expect(desk.ui.group).toEqual([])
        desk.selectGroup([a.id])
        desk.turn(2)
        expect(desk.ui.group).toEqual([])
    })
    it('筆的設定留到下次；橡皮擦不會留著，壞掉的設定用預設', () => {
        const open = () => { const h = document.createElement('div'), d = new JournalDesk(h, newBook('t', trip), 1, { fileUrl: () => '', save: () => {}, blocked: () => false }), u = JSON.parse(JSON.stringify(d.ui)); d.destroy(); return u }
        desk.setPen({ mode: 'trail', pat: 'sakura', size: 12 })
        desk.setAid({ grid: true })
        expect(open()).toMatchObject({ pen: { mode: 'trail', pat: 'sakura', size: 12 }, aid: { grid: true, guides: true } })
        desk.setPen({ mode: 'erase', erase: 'part' })
        expect(open().pen).toMatchObject({ mode: 'pen', erase: 'part' })
        localStorage.setItem('easy_trip_journal_pen_v1', '{"pen":{"mode":"x","size":"big","tape":99,"only":3}}')
        expect(open().pen).toMatchObject({ mode: 'pen', size: 7, tape: 3, only: null })
    })
    it('左頁、右頁來回切，不會翻到別面；沒有那一頁就不動', () => {
        desk.side(false)
        expect(desk.ui.cur).toBe(2)
        desk.side(true)
        expect(desk.ui.cur).toBe(1)
        desk.turn(0)
        desk.side(true)
        expect(desk.ui.cur).toBe(0)
        desk.addPage()
        desk.turn(3)
        desk.side(false)
        expect(desk.ui.cur).toBe(3)
    })
})
