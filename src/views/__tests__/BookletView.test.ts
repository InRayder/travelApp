import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { bookPrefs, reloadBooks } from '../../services/booklet'
import { useTripStore } from '../../stores/trip'
import BookletView from '../BookletView.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))

let w: VueWrapper
const t = (n: string) => `[data-test="${n}"]`
const show = async () => { w = mount(BookletView, { attachTo: document.body, global: { stubs: { 'font-awesome-icon': true } } }); await flushPromises() }
const go = (n: string) => w.get(t(n)).trigger('click')

beforeEach(async () => {
    localStorage.clear()
    reloadBooks()
    setActivePinia(createPinia())
    const store = useTripStore()
    store.$patch({
        currencies: { JPY: { code: 'JPY', symbol: '¥', rate: 0.2 } },
        travelers: ['a', 'b', 'c'], travelerNames: { a: '小安', b: '小美', c: '阿凱' },
        days: Array.from({ length: 6 }, (_, d) => ({ dateStr: `1/${d + 4} (Mon)`, events: Array.from({ length: 6 }, (_, i) => ({ id: `${d}-${i}`, time: `${10 + i}:00`, title: `第${d}天${i}站`, category: 'fun' })) })),
    } as any)
    vi.stubGlobal('print', vi.fn())
    await show()
})
afterEach(() => { w.unmount(); vi.unstubAllGlobals() })

describe('口袋書', () => {
    it('打開先看到自己那本的封面，印的時候只印這個人', async () => {
        expect(w.get(t('book-stage')).text()).toContain('的口袋書')
        await go('book-print')
        expect(window.print).toHaveBeenCalledTimes(1)
        expect(w.findAll(`${t('book-sheets')} .sheet`)).toHaveLength(2)
    })
    it('全部都印：每人正反兩面，封面各寫各的名字', async () => {
        const names = useTripStore().travelerList.map(p => p.name)
        expect(names.length).toBeGreaterThan(1)
        await go('book-print-all')
        const sheets = w.findAll(`${t('book-sheets')} .sheet`)
        expect(sheets).toHaveLength(names.length * 2)
        names.forEach((n, i) => expect(sheets[i * 2].get('[data-sheet-page="1"]').text()).toContain(`${n}的口袋書`))
    })
    it('換掉行程頁會提醒，存在這台裝置，恢復預設就回來', async () => {
        const id = useTripStore().id
        await go('book-put-gift')
        expect(bookPrefs(id).pages).toBeUndefined()
        await go('book-go-1')
        await go('book-put-gift')
        expect((bookPrefs(id).pages as string[])[0]).toBe('gift')
        expect(w.get(t('book-missing')).text()).toContain('沒放進書裡')
        await go('book-reset')
        expect(w.find(t('book-missing')).exists()).toBe(false)
    })
    it('往後移，畫面跟著那一頁走', async () => {
        await go('book-go-1')
        const before = bookPrefs(useTripStore().id).pages
        expect(before).toBeUndefined()
        await go('book-right')
        expect((bookPrefs(useTripStore().id).pages as string[]).slice(0, 2)).toEqual(['day:1', 'day:0'])
        expect(w.get(t('book-go-2')).attributes('aria-pressed')).toBe('true')
    })
    it('不印背面就只有一面；多一張紙就多一本', async () => {
        await go('book-back-none')
        expect(w.findAll(`${t('book-sheets')} .sheet`)).toHaveLength(1)
        await go('book-more')
        expect(w.findAll(`${t('book-sheets')} .sheet`)).toHaveLength(2)
        expect(w.get(t('book-stage')).text()).toContain('第 1 本')
        await go('book-less')
        expect(w.findAll(`${t('book-sheets')} .sheet`)).toHaveLength(1)
    })
    it('同一頁的插圖 id 不重複，印出來才不會缺顏色', () => {
        const ids = w.findAll('svg [id]').map(e => e.attributes('id')!)
        expect(new Set(ids).size).toBe(ids.length)
    })
    it('切到 A4 大本，小書的橫式紙張設定要拿掉', async () => {
        const paper = () => [...document.head.querySelectorAll('style')].some(s => s.textContent!.includes('landscape'))
        expect(paper()).toBe(true)
        await go('book-kind-a4')
        expect(paper()).toBe(false)
        expect(w.text()).toContain('紙膠帶')
        expect(w.find(t('book-sheets')).exists()).toBe(false)
    })
})
