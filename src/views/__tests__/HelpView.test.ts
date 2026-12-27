import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const route = reactive({ query: {} as Record<string, string>, path: '/help' })
vi.mock('vue-router', () => ({ useRoute: () => route, RouterLink: { template: '<a><slot /></a>' } }))
import HelpView from '../HelpView.vue'
import { fools, markFoolsFound } from '../../composables/useFools'

const stubs = { 'font-awesome-icon': true, ScrollRow: { template: '<div><slot /></div>' }, RouterLink: { template: '<a><slot /></a>' } }

beforeEach(() => { route.query = {}; setActivePinia(createPinia()) })

describe('使用說明頁', () => {
    it('列出章節，點開一項看到入口與 AI 次數', async () => {
        const w = mount(HelpView, { global: { stubs } })
        expect(w.find('[data-help-section="today"]').exists()).toBe(true)
        expect(w.find('[data-help-section="accounting"]').exists()).toBe(true)
        expect(w.find('[data-test="help-body-replan"]').exists()).toBe(false)
        await w.find('[data-test="help-toggle-replan"]').trigger('click')
        const body = w.find('[data-test="help-body-replan"]').text()
        expect(body).toContain('入口')
        expect(body).toContain('AI 次數')
        expect(w.find('[data-test="help-ai-table"]').text()).toContain('AI 現場重排')
    })

    it('搜尋只留下符合的並自動展開；找不到顯示提示', async () => {
        const w = mount(HelpView, { global: { stubs } })
        await w.find('[data-test="help-search"]').setValue('誰帶')
        expect(w.find('[data-help-feature="checklist-owner"]').exists()).toBe(true)
        expect(w.find('[data-test="help-body-checklist-owner"]').exists()).toBe(true)
        expect(w.find('[data-help-section="booklet"]').exists()).toBe(false)
        await w.find('[data-test="help-search"]').setValue('完全不存在的字')
        expect(w.find('[data-test="help-empty"]').exists()).toBe(true)
    })

    it('「只看有旅伴才出現」只列有旅伴標籤的功能', async () => {
        const w = mount(HelpView, { global: { stubs } })
        await w.find('[data-test="help-filter-companions"]').trigger('click')
        const ids = w.findAll('[data-help-feature]').map(e => e.attributes('data-help-feature'))
        expect(ids).toContain('votes')
        expect(ids).toContain('checklist-owner')
        expect(ids).not.toContain('booklet-make')
    })

    it('/help?f=<id> 直接打開那一項', async () => {
        route.query = { f: 'settle' }
        const w = mount(HelpView, { global: { stubs } })
        await flushPromises()
        expect(w.find('[data-test="help-body-settle"]').exists()).toBe(true)
    })

    it('藏起來的彩蛋：找到之前列表、搜尋、連結都看不到，找到後馬上出現', async () => {
        fools.found = false
        route.query = { f: 'fools-film' }
        const w = mount(HelpView, { global: { stubs } })
        await flushPromises()
        const shown = () => w.find('[data-help-feature="fools-film"]').exists()
        expect(shown()).toBe(false)
        await w.find('[data-test="help-search"]').setValue('愚人節')
        expect(w.find('[data-test="help-empty"]').exists()).toBe(true)
        markFoolsFound()
        await flushPromises()
        expect(shown()).toBe(true)
        expect(localStorage.getItem('easy_trip_fools_found_v1')).toBe('1')
        fools.found = false
    })
})
