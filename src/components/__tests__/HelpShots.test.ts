import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import HelpShots from '../HelpShots.vue'

const guide = {
    phone: [{ text: '點中間的阿琵', img: 'a-1-phone', mark: [40, 88, 20, 10] }, { text: '點「自訂」', img: 'a-2-phone', mark: [40, 55, 20, 6] }],
    desktop: [{ text: '點左邊的「編輯選單」', img: 'a-1-desktop', mark: [0, 87, 6, 6] }],
}
const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')) }
beforeEach(() => size(390, 800))

describe('HelpShots 使用說明的配圖', () => {
    it('手機看手機的圖，電腦和 iPad 看電腦的圖', async () => {
        const w = mount(HelpShots, { props: { guide } })
        await nextTick()
        expect(w.find('img').attributes('src')).toContain('help/a-1-phone.webp')
        size(1180, 820)
        await nextTick()
        expect(w.find('img').attributes('src')).toContain('help/a-1-desktop.webp')
        expect(w.text()).toContain('編輯選單')
        w.unmount()
    })

    it('按下一步換圖，最後一步回到第一步', async () => {
        const w = mount(HelpShots, { props: { guide } })
        await nextTick()
        const next = w.find('[data-test="help-shot-next"]')
        await next.trigger('click')
        expect(w.find('img').attributes('src')).toContain('a-2-phone')
        expect(next.text()).toBe('從頭看')
        await next.trigger('click')
        expect(w.find('img').attributes('src')).toContain('a-1-phone')
        w.unmount()
    })

    it('圖載不到時說一聲，步驟照樣看得到', async () => {
        const w = mount(HelpShots, { props: { guide } })
        await w.find('img').trigger('error')
        expect(w.find('[data-test="help-shot-failed"]').exists()).toBe(true)
        expect(w.text()).toContain('點「自訂」')
        w.unmount()
    })

    it('點圖看整張，按 Esc 關掉', async () => {
        const w = mount(HelpShots, { props: { guide }, attachTo: document.body })
        await w.find('[data-test="help-shot"]').trigger('click')
        expect(document.querySelector('[data-test="help-shot-big"]')).toBeTruthy()
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        await nextTick()
        expect(document.querySelector('[data-test="help-shot-big"]')).toBeNull()
        w.unmount()
    })
})
