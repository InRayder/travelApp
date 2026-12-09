import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ScrollRow from '../ScrollRow.vue'

function fakeLayout(el: HTMLElement, scrollWidth: number, clientWidth: number) {
    Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth })
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth })
}

describe('可左右捲動的天數列（電腦版）', () => {
    it('滑鼠直向滾輪會變成橫捲，捲到底就放行；兩側箭頭依位置出現', async () => {
        const w = mount(ScrollRow, { slots: { default: '<button aria-selected="false">Day 1</button>' }, global: { stubs: { FontAwesomeIcon: true } } })
        const row = w.find('[data-test="scroll-row"]').element as HTMLElement
        fakeLayout(row, 1000, 300)
        await w.find('[data-test="scroll-row"]').trigger('scroll')
        expect((w.find('[data-test="scroll-row-prev"]').element as HTMLElement).style.display).toBe('none')
        expect((w.find('[data-test="scroll-row-next"]').element as HTMLElement).style.display).toBe('')

        const ev = new WheelEvent('wheel', { deltaY: 120, cancelable: true })
        row.dispatchEvent(ev)
        expect(row.scrollLeft).toBe(120)
        expect(ev.defaultPrevented).toBe(true)

        row.scrollLeft = 700
        const atEnd = new WheelEvent('wheel', { deltaY: 120, cancelable: true })
        row.dispatchEvent(atEnd)
        expect(atEnd.defaultPrevented).toBe(false)
        await w.find('[data-test="scroll-row"]').trigger('scroll')
        expect((w.find('[data-test="scroll-row-next"]').element as HTMLElement).style.display).toBe('none')
        expect((w.find('[data-test="scroll-row-prev"]').element as HTMLElement).style.display).toBe('')
    })
})
