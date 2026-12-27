import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import FindSheet from '../phone/FindSheet.vue'

afterEach(() => { document.body.innerHTML = '' })

describe('找東西', () => {
    it('輸入框在清單上面、打開就能打字；滑清單會收鍵盤', async () => {
        setActivePinia(createPinia())
        const w = mount(FindSheet, { attachTo: document.body, props: { isOpen: false, purpose: '' }, global: { stubs: { 'font-awesome-icon': true } } })
        await w.setProps({ isOpen: true })
        await w.vm.$nextTick()
        const input = w.find('[data-test="find-input"]').element
        expect([...w.find('[data-test="find-sheet"]').element.children].map(e => e.getAttribute('data-test'))).toEqual(['find-bar', 'find-list'])
        expect(document.activeElement).toBe(input)
        await w.find('[data-test="find-list"]').trigger('touchmove')
        expect(document.activeElement).not.toBe(input)
        w.unmount()
    })
})
