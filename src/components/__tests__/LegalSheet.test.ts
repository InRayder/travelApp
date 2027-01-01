import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import LegalSheet from '../LegalSheet.vue'
import LoginTerms from '../LoginTerms.vue'
import { closeLegal, legalSheet } from '../../composables/useLegal'

const global = { stubs: { 'font-awesome-icon': true, transition: false } }
const open = async () => {
    const link = mount(LoginTerms, { global })
    const sheet = mount(LegalSheet, { global })
    await link.find('[data-test="legal-link-terms"]').trigger('click')
    await nextTick()
    return sheet
}

beforeEach(() => { closeLegal(); history.replaceState(null, '') })

describe('App 裡看條款', () => {
    it('點連結滑出來，不離開現在的網址；換頁後按返回就關掉', async () => {
        const back = vi.spyOn(history, 'back')
        const url = location.href
        const w = await open()
        expect(w.find('h1').text()).toContain('使用條款')
        await w.find('[data-test="legal-tab-privacy"]').trigger('click')
        expect(w.find('h1').text()).toContain('隱私權政策')
        expect(location.href).toBe(url)
        await w.find('[data-test="legal-close"]').trigger('click')
        expect(w.find('[data-test="legal-sheet"]').exists()).toBe(false)
        expect(back).toHaveBeenCalledTimes(1)
        back.mockRestore()
    })

    it('手機的返回鍵只關掉條款', async () => {
        const w = await open()
        window.dispatchEvent(new PopStateEvent('popstate'))
        await nextTick()
        expect(legalSheet.value).toBe('')
        expect(w.find('[data-test="legal-sheet"]').exists()).toBe(false)
    })

    it('App 裡的條款連結都不開新分頁（主畫面的 App 會跳成瀏覽器）', () => {
        const src = join(process.cwd(), 'src')
        const bad = (readdirSync(src, { recursive: true }) as string[]).filter(f => f.endsWith('.vue') && /<a [^>]*\/legal\/[^>]*target="_blank"/.test(readFileSync(join(src, f), 'utf8')))
        expect(bad).toEqual([])
    })
})
