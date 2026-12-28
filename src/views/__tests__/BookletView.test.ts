import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { bookPrefs, reloadBooks } from '../../services/booklet'
import { connectorState, forgetConnector } from '../../services/connectorLink'
import { useTripStore } from '../../stores/trip'
import BookletView from '../BookletView.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), useRoute: () => ({ query: {} }) }))
vi.mock('../../utils/idb', () => {
    const rows = new Map<string, unknown>()
    const store = () => ({ getAll: () => [...rows.values()], put: (r: { id: string }) => rows.set(r.id, structuredClone(r)), delete: (id: string) => rows.delete(id) })
    return {
        openIdb: () => ({ read: async (_: string, f: (s: unknown) => unknown) => structuredClone(f(store())), write: async (_: string, f: (s: () => unknown) => void) => f(store) }),
        isQuotaError: () => false, keepStorage: () => {},
    }
})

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
    it('貼上 Claude 做的一頁：先看，按了才放進書裡，印得出來；行程和應急頁不會被換掉', async () => {
        await go('book-ask-open')
        await w.get(t('book-code')).setValue('亂貼')
        await go('book-preview')
        await flushPromises()
        expect(w.get(t('book-problem')).text()).toContain('讀不懂')
        await w.get(t('book-code')).setValue('```json\n{"name":"找貓","title":"門司港找貓","blocks":[{"type":"check","items":["橘貓"]}]}\n```')
        await go('book-preview')
        await flushPromises()
        expect(w.get(t('book-drafts')).text()).toContain('橘貓')
        expect(w.get(t('book-sheets')).text()).not.toContain('橘貓')
        await w.get('[data-test^="book-take-"]').trigger('click')
        await flushPromises()
        expect(w.find(t('book-drafts')).exists()).toBe(false)
        expect(w.get(t('book-stage')).text()).toContain('門司港找貓')
        expect(w.get(t('book-sheets')).text()).toContain('橘貓')
        expect(w.find(t('book-missing')).exists()).toBe(false)
        expect(bookPrefs(useTripStore().id).pages).toContain('help')
    })
    it('請 Claude 做一頁：連好的不再叫人去連接，舊的連接請他重連，沒連的才有「去連接」', async () => {
        const grant = (scopes: string[]) => ({ id: 'g', kind: 'claude' as const, scopes, notes: false, createdAt: 1, usedAt: 1 })
        await go('book-ask-open')
        expect(w.get(t('book-connect')).text()).toBe('去連接')
        expect(w.find(t('book-copy')).exists()).toBe(true)

        Object.assign(connectorState, { loaded: true, grants: [grant(['trips:read'])] })
        await flushPromises()
        expect(w.get(t('book-connect')).text()).toBe('去重新連接')

        connectorState.grants = [grant(['trips:read', 'pages:draft'])]
        await flushPromises()
        expect(w.find(t('book-connect')).exists()).toBe(false)
        expect(w.find(t('book-copy')).exists()).toBe(false)
        await w.get(t('book-wish')).setValue('門司港尋寶')
        expect(w.get(t('book-say')).text()).toContain('口袋書加一頁：門司港尋寶')
        await go('book-by-hand')
        expect(w.find(t('book-copy')).exists()).toBe(true)
        forgetConnector()
    })
})
