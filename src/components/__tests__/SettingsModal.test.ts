import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { SETTINGS_INDEX } from '../../data/settingsIndex'
import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import SettingsModal from '../SettingsModal.vue'
import { displayPrefs, reloadDisplay } from '../../services/displayPrefs'
import { menuPrefs } from '../../services/menu'
import ConfirmModal from '../ConfirmModal.vue'

const mountSettings = async () => {
    const wrapper = mount(SettingsModal, {
        props: { isOpen: false },
        global: { stubs: { 'font-awesome-icon': true, transition: false } }
    })
    await wrapper.setProps({ isOpen: true })
    return wrapper
}

const clickTab = async (wrapper: Awaited<ReturnType<typeof mountSettings>>, name: string) => {
    await wrapper.find(`[data-test="settings-item-${({ AI: 'ai', '顯示與語音': 'prefs', '系統': 'system' } as Record<string, string>)[name] ?? name}"]`).trigger('click')
}

const clickButton = async (wrapper: Awaited<ReturnType<typeof mountSettings>>, text: string) => {
    await wrapper.findAll('button').find(b => b.text().includes(text))!.trigger('click')
}

beforeEach(() => {
    localStorage.clear()
    reloadDisplay()
    setActivePinia(createPinia())
})

describe('SettingsModal', () => {
    it('行程分頁：修改標題與新增旅伴會寫回 store', async () => {
        const store = useTripStore()
        store.title = '原標題'
        const wrapper = await mountSettings()

        const title = wrapper.find('input[placeholder="輸入旅遊標題"]')
        expect((title.element as HTMLInputElement).value).toBe('原標題')
        await title.setValue('新標題')
        await title.trigger('change')
        expect(store.title).toBe('新標題')

        await clickButton(wrapper, '新增旅伴')
        expect(store.travelerList.map(t => t.name)).toEqual(['我', '旅伴 2'])
    })

    it('誰看得到：四組都在，本機行程先說明只有自己看得到', async () => {
        const wrapper = await mountSettings()
        await clickTab(wrapper, 'who')
        expect(wrapper.findAll('[data-test="who-tab"] ul')).toHaveLength(4)
        expect(wrapper.find('[data-test="who-local"]').exists()).toBe(true)
    })

    it('分組清單：顯示摘要，點項目進入內容、返回回到清單', async () => {
        const store = useTripStore()
        store.title = '九州'
        const wrapper = await mountSettings()
        const item = wrapper.find('[data-test="settings-item-trip"]')
        expect(item.text()).toContain('九州')
        expect(item.text()).toContain('1 位旅伴')
        const nav = wrapper.find('nav')
        expect(nav.classes()).toContain('flex')
        await wrapper.find('[data-test="settings-item-prefs"]').trigger('click')
        expect(nav.classes()).toContain('hidden')
        expect(wrapper.text()).toContain('時間格式')
        await wrapper.find('[data-test="settings-back"]').trigger('click')
        expect(nav.classes()).not.toContain('hidden')
    })

    it('依 store.settingsTab 開啟指定分頁', async () => {
        const store = useTripStore()
        store.setSettingsOpen(true, 'ai')
        const wrapper = await mountSettings()
        expect(wrapper.text()).toContain('Google AI Studio API Key')
    })

    it('信用卡與收款帳號同一頁：標出誰看得到；沒登入先請登入', async () => {
        const store = useTripStore()
        store.setSettingsOpen(true, 'pay')
        const wrapper = await mountSettings()
        expect(wrapper.find('[data-test="wallet-cards"]').text()).toContain('只有你看得到')
        expect(wrapper.find('[data-test="wallet-pay"]').text()).toContain('旅伴看得到')
        expect(wrapper.find('[data-test="my-payment"]').exists()).toBe(false)
        await wrapper.find('[data-test="wallet-login"] button').trigger('click')
        expect(wrapper.find('[data-test="settings-item-account"]').attributes('aria-current')).toBe('page')
    })

    it('登入後：帳號頁可以跳到收款帳號', async () => {
        useAuthStore().$patch({ configured: true, ready: true, user: { uid: 'u1', name: 'Ray', email: '', photoURL: '' } } as any)
        const wrapper = await mountSettings()
        await wrapper.find('[data-test="settings-item-account"]').trigger('click')
        expect(wrapper.find('[data-test="my-payment"]').exists()).toBe(false)
        await wrapper.find('[data-test="account-open-pay"]').trigger('click')
        expect(wrapper.find('[data-test="my-payment"]').exists()).toBe(true)
    })

    it('AI 分頁：輸入 API Key 與切換即時搜尋', async () => {
        const store = useTripStore()
        const wrapper = await mountSettings()
        await clickTab(wrapper, 'AI')
        await wrapper.find('input[type="password"]').setValue('KEY')
        expect(store.settings.aiSettings?.apiKey).toBe('KEY')
        await wrapper.find('button[role="switch"]').trigger('click')
        expect(store.settings.aiSettings?.enableGoogleSearch).toBe(false)
    })

    it('搜尋：打字列出項目和位置，點了打開那一頁；找不到會說', async () => {
        const wrapper = await mountSettings()
        const search = wrapper.find('[data-test="settings-search"]')
        await search.setValue('匯率')
        expect(wrapper.find('[data-test="settings-result"]').text()).toContain('這趟行程 → 行程資訊')
        await search.setValue('通知')
        await wrapper.find('[data-test="settings-result"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-test="settings-notify"]').exists()).toBe(true)
        await search.setValue('不存在的東西')
        expect(wrapper.find('[data-test="settings-results"]').text()).toContain('找不到')
    })

    it('搜尋清單的每個位置，畫面程式裡都有', () => {
        const src = Object.values(import.meta.glob('../settings/*.vue', { query: '?raw', import: 'default', eager: true })).join('')
        for (const e of SETTINGS_INDEX) if (e.at) expect(src, e.label).toContain(`data-setting="${e.at}"`)
    })

    it('選單與捷徑：搬位置、收起來、加連結、恢復預設', async () => {
        useAuthStore().$patch({ ready: true } as any)
        const wrapper = await mountSettings()
        await clickTab(wrapper, 'menu')
        const act = async (id: string, what: string) => {
            await wrapper.find(`[data-test="menu-row-${id}"] button`).trigger('click')
            await wrapper.find(`[data-test="menu-row-${id}"] [data-test="${what}"]`).trigger('click')
        }
        const rows = (place: string) => wrapper.findAll(`[data-test="menu-${place}"] > li`).map(l => l.attributes('data-id'))
        await act('journal', 'menu-to-bar')
        expect(rows('bar')).toEqual(['today', 'itinerary', 'journal', 'accounting', 'guides', 'checklist'])
        await act('guides', 'menu-to-off')
        expect(rows('off')).toEqual(['guides'])
        await wrapper.find('[data-test="menu-row-settings"] button').trigger('click')
        expect(wrapper.find('[data-test="menu-row-settings"] [data-test="menu-to-off"]').exists()).toBe(false)

        await wrapper.find('[data-test="menu-add-link"]').trigger('click')
        const save = () => wrapper.find('[data-test="link-save"]')
        await wrapper.find('[data-test="link-url"]').setValue('http://www.klook.com')
        expect(save().attributes('disabled')).toBeDefined()
        await wrapper.find('[data-test="link-url"]').setValue('https://www.klook.com')
        await wrapper.find('[data-test="link-url"]').trigger('change')
        await save().trigger('click')
        expect(menuPrefs.value.links.map(l => l.name)).toEqual(['Klook'])
        expect(rows('more').slice(-1)[0]).toBe(menuPrefs.value.links[0].id)

        await wrapper.find('[data-test="menu-reset"]').trigger('click')
        wrapper.findComponent(ConfirmModal).vm.$emit('confirm')
        await flushPromises()
        expect(rows('bar')).toEqual(['today', 'itinerary', 'accounting', 'guides', 'checklist'])
        expect(rows('off')).toEqual([])
        expect(menuPrefs.value.links).toHaveLength(1)
    })

    it('顯示與語音：切換時間格式只存這台，不改行程', async () => {
        const store = useTripStore()
        const wrapper = await mountSettings()
        await clickTab(wrapper, '顯示與語音')
        await clickButton(wrapper, '12小時制')
        expect(displayPrefs.timeFormat).toBe('12h')
        expect(store.settings.timeFormat).toBe('24h')
    })

    it('系統分頁：清空資料後關閉設定並顯示提示', async () => {
        const store = useTripStore()
        store.loadExampleData()
        const wrapper = await mountSettings()
        await clickTab(wrapper, '系統')
        await clickButton(wrapper, '清空這趟的內容')

        const confirm = wrapper.findComponent(ConfirmModal)
        expect(confirm.props('isOpen')).toBe(true)
        confirm.vm.$emit('confirm')
        confirm.vm.$emit('close')
        await flushPromises()

        expect(store.days).toEqual([])
        expect(wrapper.emitted('close')).toHaveLength(1)
        expect(confirm.props('isOpen')).toBe(true)
        expect(confirm.props('message')).toContain('已清空')
    })

    it('系統分頁：貼上文字匯入', async () => {
        const store = useTripStore()
        const wrapper = await mountSettings()
        await clickTab(wrapper, '系統')
        await clickButton(wrapper, '匯入備份')
        await clickButton(wrapper, '文字貼上')
        await wrapper.find('textarea').setValue(JSON.stringify({ title: '匯入的行程', days: [] }))
        await clickButton(wrapper, '確認匯入')

        expect(store.title).toBe('匯入的行程')
        expect(wrapper.findComponent(ConfirmModal).props('message')).toBe('資料匯入成功')
    })

    it('系統分頁：格式錯誤時提示失敗', async () => {
        const wrapper = await mountSettings()
        await clickTab(wrapper, '系統')
        await clickButton(wrapper, '匯入備份')
        await clickButton(wrapper, '文字貼上')
        await wrapper.find('textarea').setValue('{bad')
        await clickButton(wrapper, '確認匯入')
        expect(wrapper.findComponent(ConfirmModal).props('message')).toBe('匯入失敗：格式錯誤')
        expect(wrapper.emitted('close')).toBeUndefined()
    })
})
