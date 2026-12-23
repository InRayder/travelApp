import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
const { base } = vi.hoisted(() => ({ base: vi.fn() }))
vi.mock('../../utils/mapTiles', () => ({ addBaseLayers: base }))
import RecapMap from '../recap/RecapMap.vue'

beforeEach(() => {
    setActivePinia(createPinia())
    base.mockReset().mockImplementation((_m, _id, ready) => { ready(); return [] })
})

describe('回顧的足跡地圖', () => {
    it('預設鎖住不能拖，按「移動地圖」才打開，再按一次鎖回去', async () => {
        const w = mount(RecapMap, { props: { days: [], spots: [] }, global: { stubs: { 'font-awesome-icon': true } }, attachTo: document.body })
        const draggable = () => w.find('.leaflet-container').classes().includes('leaflet-grab')
        await w.vm.$nextTick()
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
    it('底圖還沒畫好時寫「地圖載入中」，好了就收掉', async () => {
        let ready!: () => void
        base.mockImplementation((_m, _id, r) => { ready = r; return [] })
        const w = mount(RecapMap, { props: { days: [], spots: [] }, global: { stubs: { 'font-awesome-icon': true } }, attachTo: document.body })
        expect(w.find('[data-test="recap-map-loading"]').text()).toContain('地圖載入中')
        ready()
        await w.vm.$nextTick()
        expect(w.find('[data-test="recap-map-loading"]').exists()).toBe(false)
        w.unmount()
    })
})
