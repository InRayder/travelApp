import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import LegalView from '../LegalView.vue'
import { CONTACT_EMAIL, LEGAL } from '../../data/legal'

async function open(path: string) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i />' } }, { path: '/legal/:page', component: LegalView }] })
    await router.push(path)
    return mount(LegalView, { global: { plugins: [router], stubs: { 'font-awesome-icon': true } } })
}

describe('隱私與條款', () => {
    it.each([['privacy', '隱私權政策'], ['terms', '使用條款'], ['sources', '資料來源']])('%s 打得開，標題對', async (page, title) => {
        const w = await open(`/legal/${page}`)
        expect(w.find('h1').text()).toContain(title)
        expect(w.find(`[data-test="legal-tab-${page}"]`).attributes('aria-current')).toBe('page')
        expect(w.find('[data-test="legal-contact"]').exists()).toBe(!!CONTACT_EMAIL && page !== 'sources')
    })

    it('責任條款沒有免除法律不能免除的（民法 222 條）；沒填信箱時不會出現聯絡連結', () => {
        expect(JSON.stringify(LEGAL.terms)).toContain('故意或重大過失')
        if (!CONTACT_EMAIL) expect(JSON.stringify(LEGAL)).not.toContain('寫信到')
    })
})
