import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ConnectorCard from '../../components/settings/ConnectorCard.vue'
import { SETTINGS_DIALOG_KEY } from '../../components/settings/dialog'
import { checkLinked, connectorState, forgetConnector, wasLinked } from '../../services/connectorLink'
import { useAuthStore } from '../../stores/auth'
import { useConversationStore } from '../../stores/conversations'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import ConnectView from '../ConnectView.vue'

vi.mock('../../services/firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ auth: { currentUser: { getIdToken: async () => 'tok' } } }),
}))

const t = (n: string) => `[data-test="${n}"]`
const BACK = 'https://claude.ai/api/mcp/auth_callback'
const query = (more = {}) => ({ response_type: 'code', client_id: 'https://claude.ai/oauth/mcp-oauth-client-metadata', redirect_uri: BACK, code_challenge: 'c'.repeat(43), code_challenge_method: 'S256', state: 's1', resource: `${location.origin}/api/mcp`, ...more })
const grant = { id: 'g1', kind: 'claude', scopes: ['trips:read'], notes: true, createdAt: 1, usedAt: 1 }
let calls: { action: string; body: any }[] = []
let proposals: any[] = []
let grants: any[] = []
let fail = ''
const assign = vi.fn()

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    forgetConnector()
    calls = []
    fail = ''
    grants = [grant]
    assign.mockClear()
    vi.stubGlobal('location', { origin: 'http://localhost:3000', assign, search: '', pathname: '/connect' })
    vi.stubGlobal('fetch', async (url: string, init: any) => {
        const action = new URL(url, 'http://x').searchParams.get('action')!, body = JSON.parse(init.body)
        calls.push({ action, body })
        const json = (d: unknown, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => JSON.parse(JSON.stringify(d)) })
        if (fail === action) return json({ message: '這個修改已經處理過了' }, false)
        if (action === 'authorize') return json({ redirect: `${BACK}?code=abc` })
        if (action === 'revoke') grants = []
        if (action === 'take') proposals = proposals.filter(p => p.id !== body.id)
        return json({ grants, proposals: action === 'status' ? proposals.length : proposals })
    })
    const list = useTripListStore(), store = useTripStore()
    list.trips = [{ id: 't1', title: '九州', cloud: true, role: 'owner' }, { id: 't2', title: '首爾', cloud: true, role: 'owner' }] as any
    list.activeTripId = 't1'
    store.id = 't1'
    store.startDate = '2027-01-04'
    store.days = [{ dateStr: '1/4 (Mon)', events: [{ id: 'a', title: '門司港', location: '', time: '10:00', category: 'fun', cost: 5 }, { id: 'b', title: '午餐', location: '', time: '12:00', category: 'food', cost: 0 }] }] as any
    store.backups = []
    useAuthStore().$patch({ ready: true, user: { uid: 'amy', name: 'Amy' } as any })
    const was = (id: string, title: string, time: string, category = 'fun') => ({ id, title, time, category })
    proposals = [{
        id: 'p1', app: 'claude', tripId: 't1', title: '九州', reason: '早上太趕', at: 1, changes: [
            { type: 'update', day: 0, id: 'a', before: was('a', '門司港', '10:00'), set: { time: '11:00' } },
            { type: 'remove', day: 0, id: 'b', before: was('b', '午餐', '11:00', 'food') },
        ],
    }]
})

async function open(q: Record<string, string> = {}) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/connect', component: ConnectView }, { path: '/', component: { template: '<i/>' } }] })
    await router.push({ path: '/connect', query: q })
    const w = mount(ConnectView, { global: { plugins: [router], stubs: { 'font-awesome-icon': true } } })
    await flushPromises()
    return w
}

describe('授權頁', () => {
    it('不是 Claude 來的：不給按允許，也不會導去別的網站', async () => {
        const w = await open(query({ redirect_uri: 'https://evil.test/cb' }))
        expect(w.find(t('consent-bad')).exists()).toBe(true)
        expect(w.find(t('consent-allow')).exists()).toBe(false)
        expect(w.find(t('consent-deny')).exists()).toBe(false)
    })

    it('沒登入要先登入；按不要回到 Claude', async () => {
        useAuthStore().user = null
        const w = await open(query())
        expect(w.find(t('consent-login')).exists()).toBe(true)
        expect(w.find(t('consent-allow')).exists()).toBe(false)
        await w.find(t('consent-deny')).trigger('click')
        const url = new URL(assign.mock.calls[0][0])
        expect(url.origin + url.pathname).toBe(BACK)
        expect([url.searchParams.get('error'), url.searchParams.get('state')]).toEqual(['access_denied', 's1'])
        expect(calls).toEqual([])
    })

    it('不在名單上的 App 不能連', async () => {
        const w = await open(query({ client_id: 'grok', redirect_uri: 'https://grok.com/connectors-oauth-exchange-code/' }))
        expect(w.find(t('consent-bad')).text()).toContain('只有 Claude 能連接')
        expect(w.find(t('consent-allow')).exists()).toBe(false)
    })

    it('備註、清單預設不給；取消「提出修改」「做頁面」會照著送', async () => {
        const w = await open(query())
        expect((w.find(t('consent-notes')).element as HTMLInputElement).checked).toBe(false)
        expect((w.find(t('consent-lists')).element as HTMLInputElement).checked).toBe(false)
        await w.find(t('consent-propose')).setValue(false)
        await w.find(t('consent-pages')).setValue(false)
        await w.find(t('consent-allow')).trigger('click')
        await flushPromises()
        expect(calls[0]).toMatchObject({ action: 'authorize', body: { without: ['trips:propose', 'pages:draft'], also: ['guides:read'], notes: false, request: query() } })
        expect(assign).toHaveBeenCalledWith(`${BACK}?code=abc`)
        expect(wasLinked()).toBe(true)
    })

    it('失敗會說原因，可以再按', async () => {
        fail = 'authorize'
        const w = await open(query())
        await w.find(t('consent-allow')).trigger('click')
        await flushPromises()
        expect(w.find(t('consent-error')).text()).toContain('已經處理過')
        expect(w.find(t('consent-allow')).attributes('disabled')).toBeUndefined()
        expect(assign).not.toHaveBeenCalled()
    })
})

describe('看 AI 提的修改', () => {
    it('打開不會改行程；後來被改過的先不勾；套用後可以復原', async () => {
        const store = useTripStore(), w = await open()
        expect(w.text()).toContain('早上太趕')
        expect(w.text()).toContain('Claude')
        expect((w.find(t('pick-0')).element as HTMLInputElement).checked).toBe(true)
        expect((w.find(t('pick-1')).element as HTMLInputElement).checked).toBe(false)
        expect(w.find(t('state-1')).text()).toContain('有人改過')
        expect(store.days[0].events[0].time).toBe('10:00')

        await w.find(t('proposal-apply')).trigger('click')
        await flushPromises()
        expect(store.days[0].events.map(e => [e.id, e.time, e.cost])).toEqual([['a', '11:00', 5], ['b', '12:00', 0]])
        expect(connectorState.waiting).toBe(0)
        await w.find(t('conn-undo')).trigger('click')
        expect(store.days[0].events[0].time).toBe('10:00')
    })

    const bill = (more = {}) => ({ type: 'expense', id: '', day: -1, before: { title: '一蘭', time: '' }, set: { title: '一蘭', amount: 1980, currency: 'JPY', category: 'food', date: '1/4', ...more } })
    it('記帳：沒選誰付的不能套用；記好可以復原；只能記帳的旅伴也能用', async () => {
        const store = useTripStore()
        Object.assign(store, { travelers: ['u1', 'u2'], travelerNames: { u1: '我', u2: '小美' }, expenses: [] })
        useTripListStore().trips[0] = { id: 't1', title: '九州', cloud: true, role: 'member', canEdit: false, canExpense: true } as any
        proposals = [{ ...proposals[0], changes: [bill(), bill({ title: '計程車', payer: 'u1', onlyPayer: true, amount: 900 })] }]
        const w = await open()
        expect(w.find(t('proposal-apply')).attributes('disabled')).toBeDefined()
        await w.find(t('proposal-payer')).setValue('u2')
        await w.find(t('proposal-apply')).trigger('click')
        await flushPromises()
        expect(store.expenses.map(e => [e.title, e.payer, e.involved])).toEqual([['一蘭', 'u2', ['u1', 'u2']], ['計程車', 'u1', ['u1']]])
        await w.find(t('conn-undo')).trigger('click')
        expect(store.expenses).toEqual([])
    })
    it('記帳：沒有記帳權限、已經結算都不能套用，也不會拿掉那一份', async () => {
        const store = useTripStore()
        proposals = [{ ...proposals[0], changes: [bill({ payer: 'u1' })] }]
        useTripListStore().trips[0] = { id: 't1', title: '九州', cloud: true, role: 'member', canEdit: true, canExpense: false } as any
        const w = await open()
        expect(w.find(t('proposal-blocked')).text()).toContain('記帳權限')
        useTripListStore().trips[0] = { id: 't1', title: '九州', cloud: true, role: 'owner' } as any
        store.settlement = { at: 'x' } as any
        await flushPromises()
        expect(w.find(t('proposal-blocked')).text()).toContain('已經結算')
        expect(w.find(t('proposal-apply')).attributes('disabled')).toBeDefined()
        expect(calls.some(c => c.action === 'take')).toBe(false)
    })
    it('會話句：只能檢視也能放；中文一樣的換翻譯；可以復原', async () => {
        const talk = useConversationStore(), say = (chinese: string, local: string) => ({ type: 'phrase', id: '', day: -1, before: { title: chinese, time: '' }, set: { chinese, local, lang: 'ja' } })
        useTripListStore().trips[0] = { id: 't1', title: '九州', cloud: true, role: 'member' } as any
        talk.customPhrases = [{ id: '1', chinese: '我過敏', japanese: '舊', lang: 'ja' }]
        proposals = [{ ...proposals[0], changes: [say('我過敏。', '新'), say('請退稅', '免税')] }]
        const w = await open()
        await w.find(t('proposal-apply')).trigger('click')
        await flushPromises()
        expect(talk.customPhrases.map(p => [p.chinese, p.japanese])).toEqual([['我過敏', '新'], ['請退稅', '免税']])
        await w.find(t('conn-undo')).trigger('click')
        expect(talk.customPhrases.map(p => p.japanese)).toEqual(['舊'])
    })

    it('攻略和清單：套用、復原一次到位，不會說要重查交通', async () => {
        const store = useTripStore()
        store.attractionGuides = {}
        store.checklists = []
        proposals[0].changes = [{ type: 'guide', op: 'add', name: '一蘭', set: { category: 'food' } }, { type: 'list', op: 'add', list: '衣物', set: { text: '發熱衣' } }]
        const w = await open()
        expect(w.text()).toContain('清單：衣物（新的）')
        await w.find(t('proposal-apply')).trigger('click')
        await flushPromises()
        expect([Object.keys(store.attractionGuides), store.checklists[0].items[0].text]).toEqual([['一蘭'], '發熱衣'])
        expect(w.find(t('conn-done')).text()).not.toContain('交通')
        expect(w.find(t('conn-see')).text()).toBe('看攻略')
        await w.find(t('conn-undo')).trigger('click')
        expect([store.attractionGuides, store.checklists]).toEqual([{}, []])
    })

    it('套用後又改過行程，就不給復原', async () => {
        const store = useTripStore(), w = await open()
        await w.find(t('proposal-apply')).trigger('click')
        await flushPromises()
        store.days[0].events[1].title = '拉麵'
        await flushPromises()
        expect(w.find(t('conn-undo')).exists()).toBe(false)
        expect(w.find(t('conn-done')).exists()).toBe(true)
    })

    it('別台裝置已經處理過：不會再套用一次', async () => {
        fail = 'take'
        const store = useTripStore(), w = await open()
        await w.find(t('proposal-apply')).trigger('click')
        await flushPromises()
        expect(store.days[0].events[0].time).toBe('10:00')
        expect(w.find(t('conn-done')).exists()).toBe(false)
    })

    it('按不要：行程不動，那一份收起來', async () => {
        const w = await open()
        await w.find(t('proposal-drop')).trigger('click')
        await flushPromises()
        expect(useTripStore().days[0].events[0].time).toBe('10:00')
        expect(w.find(t('conn-empty')).exists()).toBe(true)
    })

    it('只能檢視的人不能套用', async () => {
        useTripListStore().trips[0].role = 'member' as any
        const w = await open()
        expect(w.find(t('proposal-apply')).attributes('disabled')).toBeDefined()
        expect(w.text()).toContain('只能檢視')
    })

    it('別趟的先切過去才看得到內容；從連結打開會自動切', async () => {
        proposals[0].tripId = 't2'
        const load = vi.spyOn(useTripStore(), 'loadData').mockImplementation(function (this: any, id: string) { useTripStore().id = id } as any)
        const w = await open()
        expect(w.find(t('proposal-apply')).exists()).toBe(false)
        await w.find(t('proposal-open')).trigger('click')
        expect(load).toHaveBeenLastCalledWith('t2')
        load.mockClear()
        useTripStore().id = 't1'
        await open({ p: 'p1' })
        expect(load).toHaveBeenCalledTimes(1)
    })
})

describe('Claude 排的新行程', () => {
    beforeEach(() => {
        proposals = [{
            id: 'n1', app: 'claude', tripId: '', title: '由布院', reason: '慢慢泡湯', at: 1,
            newTrip: { title: '由布院', startDate: '2027-03-01', days: 2, country: '日本', city: '由布院', people: 2 },
            changes: [
                { type: 'guide', op: 'add', name: '金鱗湖', set: { desc: '湖' } },
                { type: 'add', day: 0, id: '', set: { title: '金鱗湖', time: '15:00', lat: 33.2, lng: 131.3 } },
                { type: 'add', day: 0, id: '', set: { title: '午餐', time: '12:00', category: 'food' } },
                { type: 'list', op: 'add', list: '衣物', set: { text: '發熱衣' } },
            ],
        }]
    })

    it('看過、取消不要的，按建立才有；原本那趟不動', async () => {
        const store = useTripStore(), list = useTripListStore(), w = await open({ p: 'n1' })
        expect(w.find(t('new-trip-when')).text()).toContain('2027 年 3/1')
        expect(w.find(t('new-trip-day-0')).text().indexOf('午餐')).toBeLessThan(w.find(t('new-trip-day-0')).text().indexOf('金鱗湖'))
        expect(w.find(t('new-trip-day-1')).text()).toContain('這天空著')
        expect(list.trips).toHaveLength(2)
        expect(w.findAll('[data-test^="new-pick-"]').every(x => (x.element as HTMLInputElement).checked)).toBe(true)
        await w.find(t('new-pick-2')).setValue(false)
        await w.find(t('new-trip-title')).setValue('泡湯')
        await w.find(t('new-trip-sync')).setValue(false)
        await w.find(t('new-trip-create')).trigger('click')
        await flushPromises()
        expect(list.trips).toHaveLength(3)
        expect([store.title, store.startDate, store.days.length, store.travelers.length, store.destination.id]).toEqual(['泡湯', '2027-03-01', 2, 2, 'jp'])
        expect(store.days[0].events.map(e => [e.title, e.linkedGuide])).toEqual([['金鱗湖', '金鱗湖']])
        const names = store.checklists.flatMap(c => c.items.map(i => i.text))
        expect(names).toContain('發熱衣')
        expect(names.length).toBeGreaterThan(5)
        expect(calls.filter(c => c.action === 'take')).toHaveLength(1)
    })

    it('別台裝置建過了就不會再建；不要就收起來', async () => {
        fail = 'take'
        const w = await open()
        await w.find(t('new-trip-create')).trigger('click')
        await flushPromises()
        expect(useTripListStore().trips).toHaveLength(2)
        fail = ''
        await w.find(t('new-trip-drop')).trigger('click')
        await flushPromises()
        expect(useTripListStore().trips).toHaveLength(2)
        expect(w.find(t('conn-empty')).exists()).toBe(true)
    })
})

describe('設定裡的 Claude', () => {
    const show = async () => {
        const dialog = { open: (_t: string, _m: string, yes: () => void) => yes(), openAlert: vi.fn() }
        const w = mount(ConnectorCard, { global: { stubs: { 'font-awesome-icon': true }, provide: { [SETTINGS_DIALOG_KEY as symbol]: dialog } } })
        await flushPromises()
        return w
    }
    it('看得到連接、網址和等著看的修改；中斷後就沒了', async () => {
        const w = await show()
        expect(w.find(t('conn-url')).text()).toBe('http://localhost:3000/api/mcp')
        expect(w.find(t('conn-review')).text()).toContain('1 份')
        expect(w.find(t('conn-grant')).text()).toContain('不能提出修改')
        proposals = []
        await w.find(t('conn-revoke')).trigger('click')
        await flushPromises()
        expect(calls.find(c => c.action === 'revoke')!.body).toEqual({ id: 'g1' })
        expect(w.find(t('conn-grant')).exists()).toBe(false)
        expect(wasLinked()).toBe(false)
    })
    it('一鍵加到 Claude：名稱和網址都填好；去連好再回來會自己更新', async () => {
        grants = []
        const w = await show(), link = new URL(w.find(t('conn-add-claude')).attributes('href')!)
        expect(link.origin + link.pathname).toBe('https://claude.ai/customize/connectors')
        expect(Object.fromEntries(link.searchParams)).toEqual({ modal: 'add-custom-connector', connectorName: '阿琵出發 Apipi Trip', connectorUrl: 'http://localhost:3000/api/mcp' })
        grants = [grant]
        document.dispatchEvent(new Event('visibilitychange'))
        await flushPromises()
        expect(w.find(t('conn-grant')).exists()).toBe(true)
        expect(w.find(t('conn-add-claude')).exists()).toBe(false)
        w.unmount()
    })
    it('在別台裝置連的：這台一天問一次，知道後就會提醒', async () => {
        grants = []; proposals = []
        expect(await checkLinked()).toBe(false)
        expect(await checkLinked()).toBe(false)
        expect(calls).toHaveLength(1)
        forgetConnector()
        grants = [grant]
        expect(await checkLinked()).toBe(true)
        expect(await checkLinked()).toBe(true)
        expect(calls).toHaveLength(2)
    })
    it('讀不到會說，可以再試', async () => {
        fail = 'status'
        expect((await show()).find(t('conn-error')).exists()).toBe(true)
    })
})
