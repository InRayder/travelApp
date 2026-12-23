import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import RecapExport from '../recap/RecapExport.vue'

const recap = { title: 'T', days: [], favorites: [], letdowns: [], spend: { count: 0 }, stats: { days: 1, stops: 0, km: 0, transportTypes: [], photos: 0 } } as any
const open = () => mount(RecapExport, {
    props: { recap, travelers: ['我', '小美'], dateRange: '', city: '', money: (n: number) => `${n}`, myUid: 'me', showOthers: false },
    global: { stubs: { 'font-awesome-icon': true } }, attachTo: document.body,
})

describe('回顧的「文字」分頁', () => {
    it('複製的是改過的內容；換用途會重新整理', async () => {
        const writeText = vi.fn(async () => {})
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
        const w = open()
        await w.find('[data-test="recap-export-text"]').setValue('我改過的')
        await w.find('[data-test="recap-export-copy"]').trigger('click')
        await flushPromises()
        expect(writeText).toHaveBeenCalledWith('我改過的')
        expect(w.find('[data-test="recap-export-copy"]').text()).toContain('複製好了')
        await w.find('[data-test="recap-export-goal-data"]').trigger('click')
        expect((w.find('[data-test="recap-export-text"]').element as HTMLTextAreaElement).value).toMatch(/^# 旅程資料/)
        w.unmount()
    })

    it('不能自動複製時，把文字選起來並說怎麼做', async () => {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => { throw new Error('no') }) }, configurable: true })
        const w = open()
        await w.find('[data-test="recap-export-copy"]').trigger('click')
        await flushPromises()
        expect(w.find('[role="alert"]').text()).toContain('長按')
        w.unmount()
    })
})
