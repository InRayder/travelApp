import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import RecapMap from '../recap/RecapMap.vue'

beforeEach(() => setActivePinia(createPinia()))

describe('回顧的足跡地圖', () => {
    it('預設鎖住不能拖，按「移動地圖」才打開，再按一次鎖回去', async () => {
        const w = mount(RecapMap, { props: { days: [], spots: [] }, global: { stubs: { 'font-awesome-icon': true } }, attachTo: document.body })
        const draggable = () => w.find('.leaflet-container').classes().includes('leaflet-grab')
        const btn = w.find('[data-test="recap-map-lock"]')
        expect(btn.text()).toBe('移動地圖')
        expect(draggable()).toBe(false)
        await btn.trigger('click')
        expect(btn.text()).toBe('鎖定地圖')
        expect(draggable()).toBe(true)
        await btn.trigger('click')
        expect(draggable()).toBe(false)
        w.unmount()
    })
})
