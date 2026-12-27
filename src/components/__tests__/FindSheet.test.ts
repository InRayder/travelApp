import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import FindSheet from '../phone/FindSheet.vue'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('找東西', () => {
    it('鍵盤停下來沒有再通知，也會貼齊；外層一直蓋滿整頁', async () => {
        vi.useFakeTimers()
        setActivePinia(createPinia())
        const v = Object.assign(new EventTarget(), { offsetTop: 0, height: 800 })
        vi.stubGlobal('visualViewport', v)
        const w = mount(FindSheet, { props: { isOpen: false, purpose: '' }, global: { stubs: { 'font-awesome-icon': true } } })
        await w.setProps({ isOpen: true })
        v.height = 410
        v.dispatchEvent(new Event('resize'))
        v.height = 458
        await vi.advanceTimersByTimeAsync(1000)
        expect(w.find('[data-test="find-box"]').attributes('style')).toContain('height: 458px')
        expect(w.find('[data-test="find-sheet"]').classes()).toContain('inset-0')
        w.unmount()
    })
})
