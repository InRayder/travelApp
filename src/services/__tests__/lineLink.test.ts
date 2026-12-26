import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LineInbox from '../../components/LineInbox.vue'
import LineConnect from '../../components/settings/LineConnect.vue'
import { SETTINGS_DIALOG_KEY } from '../../components/settings/dialog'
import { orderImport } from '../../composables/useOrderImport'
import { useAuthStore } from '../../stores/auth'
import { forgetLine, lineState, sendCodeUrl, wasLinked } from '../lineLink'

vi.mock('../firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ auth: { currentUser: { getIdToken: async () => 'tok' } } }),
}))

const t = (n: string) => `[data-test="${n}"]`
const item = (id: string, kind: string, more = {}) => ({ id, kind, name: '', url: '', text: '', at: 1, seen: false, ...more })
let server: any
let calls: string[] = []
let fileOk = true
const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 410, json: async () => body, blob: async () => new Blob(['x']) })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useAuthStore().user = { uid: 'amy', name: 'Amy' } as any
    forgetLine()
    Object.assign(orderImport, { open: false, file: null })
    calls = []
    fileOk = true
    server = { ready: true, link: null, groups: [], items: [] }
    vi.stubGlobal('fetch', async (url: string) => {
        const action = new URL(url, 'http://x').searchParams.get('action')!
        calls.push(action)
        if (action === 'code') return json({ code: 'ABCD-2345', expiresAt: Date.now() + 600_000, botId: '@api' })
        if (action === 'file' && !fileOk) return json({ message: '請再傳一次給阿琵' }, false)
        if (action === 'unlink') server = { ready: true, link: null, items: [] }
        return json(JSON.parse(JSON.stringify(server)))
    })
})

const global = { stubs: { 'font-awesome-icon': true } }
const dialog = { open: (_t: string, _m: string, yes: () => void) => yes(), openAlert: vi.fn() }
const connect = async () => {
    const w = mount(LineConnect, { global: { ...global, provide: { [SETTINGS_DIALOG_KEY as symbol]: dialog } } })
    await flushPromises()
    return w
}

describe('連接 LINE', () => {
    it('管理者沒設定時整塊不出現', async () => {
        server.ready = false
        expect((await connect()).find(t('line-connect')).exists()).toBe(false)
    })
    it('拿代碼 → 還沒傳會提醒 → 傳好就連上 → 中斷', async () => {
        const w = await connect()
        await w.find(t('line-start')).trigger('click')
        await flushPromises()
        expect(w.find(t('line-code')).text()).toBe('ABCD-2345')
        expect(w.find(t('line-send')).attributes('href')).toBe(sendCodeUrl('@api', 'ABCD-2345'))
        await w.find(t('line-check')).trigger('click')
        await flushPromises()
        expect(w.find(t('line-error')).text()).toContain('還沒收到')
        server.link = { name: '小美', createdAt: 1, usedAt: 1 }
        await w.find(t('line-check')).trigger('click')
        await flushPromises()
        expect(w.find(t('line-linked')).text()).toContain('小美')
        expect(wasLinked()).toBe(true)
        await w.find(t('line-unlink')).trigger('click')
        await flushPromises()
        expect(w.find(t('line-start')).exists()).toBe(true)
        expect(wasLinked()).toBe(false)
    })
})

describe('能問行程的群組', () => {
    it('列出來，可以取消；沒有就教怎麼加', async () => {
        server.link = { name: '小美', createdAt: 1, usedAt: 1 }
        server.groups = [{ id: 'g1', name: '九州旅伴', trip: '九州', by: '', createdAt: 1 }]
        const w = await connect()
        expect(w.find(t('line-group')).text()).toMatch(/九州旅伴.*看「九州」/)
        await w.find(t('line-group-remove')).trigger('click')
        await flushPromises()
        expect(calls).toContain('ungroup')
        expect(w.find(t('line-group')).exists()).toBe(false)
        expect(w.find(t('line-groups')).text()).toContain('傳「群組」')
    })
})

describe('旅伴開的群組', () => {
    it('沒連 LINE 的擁有者也看得到是誰開的；自己中斷 LINE 不會把它藏起來', async () => {
        server.groups = [{ id: 'g2', name: '', trip: '九州', by: '阿本', createdAt: 1 }]
        const w = await connect()
        expect(w.find(t('line-group-by')).text()).toContain('阿本開的')
        expect(w.find(t('line-start')).exists()).toBe(true)
        server.link = lineState.link = { name: '小美', createdAt: 1, usedAt: 1 }
        await flushPromises()
        await w.find(t('line-unlink')).trigger('click')
        await flushPromises()
        expect(w.findAll(t('line-group'))).toHaveLength(1)
    })
})

describe('LINE 傳來的東西', () => {
    const inbox = async () => {
        const w = mount(LineInbox, { global })
        await flushPromises()
        return w
    }
    it('沒有就不出現；沒登入不會去問', async () => {
        expect((await inbox()).find(t('line-inbox')).exists()).toBe(false)
        calls = []
        useAuthStore().user = null
        await inbox()
        expect(calls).toEqual([])
    })
    it('PDF 交給匯入訂單，標成看過，不會自己消失', async () => {
        server.items = [item('1', 'pdf', { name: '機票.pdf' })]
        const w = await inbox()
        expect(w.find(t('line-other')).exists()).toBe(false)
        await w.find(t('line-order')).trigger('click')
        await flushPromises()
        expect(orderImport.open).toBe(true)
        expect(orderImport.file).toMatchObject({ name: '機票.pdf', type: 'application/pdf' })
        expect(w.text()).toContain('看過了')
        expect(calls).toContain('seen')
        await w.find(t('line-remove')).trigger('click')
        await flushPromises()
        expect(lineState.items).toHaveLength(0)
    })
    it('連結交給分享頁選要放哪裡', async () => {
        server.items = [item('2', 'link', { url: 'https://a.com', text: '好吃' })]
        const w = await inbox()
        await w.find(t('line-other')).trigger('click')
        await flushPromises()
        expect(w.emitted('open')![0][0]).toMatchObject({ url: 'https://a.com', text: '好吃', image: '' })
    })
    it('LINE 已經刪掉檔案時說清楚，不打開空的視窗', async () => {
        fileOk = false
        server.items = [item('3', 'image')]
        const w = await inbox()
        await w.find(t('line-order')).trigger('click')
        await flushPromises()
        expect(w.find(t('line-inbox-error')).text()).toContain('再傳一次')
        expect(orderImport.open).toBe(false)
    })
})
