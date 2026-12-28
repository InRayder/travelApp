import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { ref } from 'vue'
import { useTripStore } from '../../stores/trip'

const route = { query: {} as Record<string, string>, path: '/share' }
const push = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: vi.fn() }) }))
const aiOn = ref(false)
vi.mock('../../composables/useAiAvailable', () => ({ useAiAvailable: () => aiOn }))
const classifyShare = vi.fn()
vi.mock('../../services/shareInbox', async (orig) => ({ ...(await orig() as any), classifyShare: (...a: any[]) => classifyShare(...a) }))
import ShareView from '../ShareView.vue'
import { orderImport } from '../../composables/useOrderImport'
import { listImportOpen } from '../../composables/useListImport'

enableAutoUnmount(afterEach)

const stubs = { 'font-awesome-icon': true, AddToItineraryModal: true }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    route.query = {}
    push.mockReset()
    classifyShare.mockReset()
    aiOn.value = false
})

describe('放進來頁', () => {
    it('沒有內容時可以貼上；商品網址預選購物清單，加到「購物清單」並附連結', async () => {
        const store = useTripStore()
        const w = mount(ShareView, { global: { stubs } })
        await w.find('[data-test="share-paste-text"]').setValue('博多通りもん https://item.rakuten.co.jp/meigetsudo/1')
        await w.find('[data-test="share-paste-go"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="share-kind-shopping"]').attributes('aria-checked')).toBe('true')
        expect(w.find('[data-test="share-kind-expense"]').exists()).toBe(false)
        await w.find('[data-test="share-shop-item-0"]').setValue('博多通りもん（明月堂）')
        await w.find('[data-test="share-save-shopping"]').trigger('click')
        const cat = store.checklists.find(c => c.name === '購物清單')!
        expect(cat.items.map(i => i.text)).toEqual(['博多通りもん（明月堂）'])
        expect(cat.items[0].link).toBe('https://item.rakuten.co.jp/meigetsudo/1')
        // 加好後畫面清空，回到可以貼下一筆的狀態，留一行提示可點過去看
        await flushPromises()
        expect(w.find('[data-test="share-paste"]').exists()).toBe(true)
        expect((w.find('[data-test="share-paste-text"]').element as HTMLTextAreaElement).value).toBe('')
        expect(w.find('[data-test="share-last-saved"]').text()).toContain('購物清單')
        expect(push).not.toHaveBeenCalled()
        await w.find('[data-test="share-last-saved-go"]').trigger('click')
        expect(push).toHaveBeenCalledWith({ path: '/checklist', query: { cat: cat.id } })
        expect(w.find('[data-test="share-last-saved"]').exists()).toBe(false)
    })

    it('三種匯入放一起；沒開通 AI 就沒有攻略，選了攻略會打開攻略頁的匯入', async () => {
        const w = mount(ShareView, { global: { stubs } })
        const rows = () => w.findAll('[data-test="share-imports"] button').map(b => b.find('b').text())
        expect(rows()).toEqual(['訂單', 'Google 地圖清單'])
        aiOn.value = true
        await flushPromises()
        expect(rows()).toEqual(['訂單', '攻略', 'Google 地圖清單'])
        await w.find('[data-test="share-guide"]').trigger('click')
        expect(push).toHaveBeenCalledWith({ path: '/guides', query: { import: '1' } })
        await w.find('[data-test="share-order"]').trigger('click')
        await w.find('[data-test="share-list"]').trigger('click')
        expect([orderImport.open, listImportOpen.value]).toEqual([true, true])
        orderImport.open = listImportOpen.value = false
    })

    it('GET 分享進來，AI 判斷是攻略；可以改選，加到攻略想去', async () => {
        aiOn.value = true
        classifyShare.mockResolvedValue({ kind: 'guide', reason: '是一家拉麵店', place: { title: '一蘭 中洲店', location: '福岡・中洲', desc: '24 小時拉麵', tags: [], highlights: [], tips: '' }, shopping: [{ name: '一蘭泡麵', price: 2000, currency: 'JPY' }], byAi: true })
        route.query = { text: '一蘭好好吃 https://www.instagram.com/p/abc' }
        const store = useTripStore()
        const w = mount(ShareView, { global: { stubs } })
        await flushPromises()
        expect(classifyShare).toHaveBeenCalledOnce()
        expect(w.find('[data-test="share-reason"]').text()).toContain('是一家拉麵店')
        expect(w.find('[data-test="share-kind-guide"]').attributes('aria-checked')).toBe('true')
        // 改選購物清單看得到 AI 抓的商品
        await w.find('[data-test="share-kind-shopping"]').trigger('click')
        expect((w.find('[data-test="share-shop-item-0"]').element as HTMLInputElement).value).toBe('一蘭泡麵（¥2,000）')
        await w.find('[data-test="share-kind-guide"]').trigger('click')
        expect((w.find('[data-test="share-place-title"]').element as HTMLInputElement).value).toBe('一蘭 中洲店')
        await w.find('[data-test="share-save-place"]').trigger('click')
        const g = store.attractionGuides['一蘭 中洲店']
        expect(g.media_type).toBe('instagram')
        expect(g.status).toBe('want_to_go')
        await flushPromises()
        expect(w.find('[data-test="share-paste"]').exists()).toBe(true)
        expect(w.find('[data-test="share-last-saved"]').text()).toContain('一蘭 中洲店')
    })

    it('IG 只給網址：提示貼文字或截圖，補上後重新判斷', async () => {
        aiOn.value = true
        classifyShare.mockResolvedValueOnce({ kind: 'guide', reason: '看不出店名', place: { title: '', location: '', desc: '', tags: [], highlights: [], tips: '' }, shopping: [], byAi: true })
        classifyShare.mockResolvedValueOnce({ kind: 'guide', reason: '拉麵店', place: { title: '一蘭 中洲店', location: '福岡・中洲', desc: '', tags: [], highlights: [], tips: '' }, shopping: [], byAi: true })
        route.query = { text: 'https://www.instagram.com/p/abc/?igsh=xyz' }
        const w = mount(ShareView, { global: { stubs } })
        await flushPromises()
        expect(w.find('[data-test="share-need-more"]').exists()).toBe(true)
        await w.find('[data-test="share-more-text"]').setValue('一蘭 中洲店 24 小時營業 #福岡美食')
        await w.find('[data-test="share-more-go"]').trigger('click')
        await flushPromises()
        expect(classifyShare).toHaveBeenCalledTimes(2)
        expect(classifyShare.mock.calls[1][0].text).toContain('一蘭 中洲店')
        expect(w.find('[data-test="share-need-more"]').exists()).toBe(false)
        expect((w.find('[data-test="share-place-title"]').element as HTMLInputElement).value).toBe('一蘭 中洲店')
    })

    it('按「貼上」讀剪貼簿直接判斷；讀不到時提示長按貼上', async () => {
        const readText = vi.fn().mockResolvedValue('福岡必買：博多通りもん、明太子仙貝 https://item.rakuten.co.jp/x')
        Object.defineProperty(navigator, 'clipboard', { value: { readText }, configurable: true })
        const w = mount(ShareView, { global: { stubs } })
        await w.find('[data-test="share-paste-clipboard"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="share-kind-shopping"]').attributes('aria-checked')).toBe('true')
        w.unmount()
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
        const w2 = mount(ShareView, { global: { stubs } })
        await w2.find('[data-test="share-paste-clipboard"]').trigger('click')
        await flushPromises()
        expect(w2.find('[data-test="share-clipboard-note"]').text()).toContain('長按')
    })

    it('購物清單同樣的字不重複加', () => {
        const store = useTripStore()
        expect(store.addShoppingItems([{ text: 'A' }, { text: 'A ' }, { text: 'B' }])).toBe(2)
        expect(store.addShoppingItems([{ text: 'A' }])).toBe(0)
        expect(store.checklists.filter(c => c.name === '購物清單')).toHaveLength(1)
    })
})
