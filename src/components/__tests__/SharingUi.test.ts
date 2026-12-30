import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const { syncState, fetchInvite, joinTrip, createInvite, setMemberTraveler, isAlreadyIn } = vi.hoisted(() => ({
    isAlreadyIn: vi.fn(async (_i: unknown) => false),
    setMemberTraveler: vi.fn(async (..._a: unknown[]) => {}),
    syncState: { tripId: 't1', members: [] as any[] },
    fetchInvite: vi.fn(),
    joinTrip: vi.fn(async (_c: string, _t?: unknown) => 't1'),
    createInvite: vi.fn(async (_t: string, _o: any) => ({ code: 'abc123', tripId: 't1', tripTitle: '京都', canEdit: false, canExpense: true, createdBy: 'u1', createdByName: 'A', createdAt: '2026-12-08', expiresAt: Date.now() + 86400000, revoked: false }))
}))

vi.mock('../../services/cloudSync', async () => { const { reactive } = await import('vue'); return { syncState: reactive(syncState), uploadLocalTrip: vi.fn() } })
vi.mock('../../services/members', async () => {
    const real = await vi.importActual<any>('../../services/members')
    return {
        ...real,
        fetchInvite: (c: string) => fetchInvite(c),
        joinTrip: (c: string, t?: unknown) => joinTrip(c, t),
        createInvite: (t: string, o: any) => createInvite(t, o),
        listInvites: vi.fn(async () => []),
        setMemberTraveler: (...a: unknown[]) => setMemberTraveler(...a),
        isAlreadyIn: (i: unknown) => isAlreadyIn(i),
        updateMemberPerms: vi.fn(), removeMember: vi.fn(), revokeInvite: vi.fn(), leaveTrip: vi.fn()
    }
})

import SettingsMembersTab from '../settings/SettingsMembersTab.vue'
import JoinTripModal from '../JoinTripModal.vue'
import { SETTINGS_DIALOG_KEY } from '../settings/dialog'
import { useConfirmModal } from '../../composables/useConfirmModal'
import { useAuthStore } from '../../stores/auth'
import { useTripListStore } from '../../stores/tripList'
import { pendingInvite } from '../../services/inviteLink'
import { syncState as liveSync } from '../../services/cloudSync'

const me = { uid: 'u1', name: 'A', photoURL: '', provider: 'google.com' }

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    const list = useTripListStore()
    list.trips = [{ id: 't1', title: '京都', ownerId: 'u1', collaborators: [], createdAt: '', updatedAt: '', cloud: true, role: 'owner', canEdit: true, canExpense: true, memberCount: 2 }]
    list.activeTripId = 't1'
    liveSync.members = [
        { uid: 'u1', name: 'A', photoURL: '', role: 'owner', canEdit: true, canExpense: true, joinedAt: '', traveler: '' },
        { uid: 'u2', name: '小明', photoURL: '', role: 'member', canEdit: false, canExpense: true, joinedAt: '1', traveler: '' }
    ]
})

const stubs = { 'font-awesome-icon': true }

describe('成員分頁', () => {
    it('擁有者看到成員權限，可以產生只能記帳的邀請連結', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.user = me
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => {}) }, configurable: true })
        const wrapper = mount(SettingsMembersTab, { global: { stubs, provide: { [SETTINGS_DIALOG_KEY as symbol]: useConfirmModal() } } })
        await flushPromises()
        const rows = wrapper.findAll('[data-test="member-row"]')
        expect(rows).toHaveLength(2)
        expect(rows[0].text()).toContain('擁有者')
        expect(rows[1].text()).toContain('只能記帳')
        await wrapper.find('[data-test="invite-can-edit"]').setValue(false)
        await wrapper.find('[data-test="create-invite"]').trigger('click')
        await flushPromises()
        expect(createInvite).toHaveBeenCalledWith('t1', { canEdit: false, canExpense: true, days: 7, offline: true })
        expect(wrapper.text()).toContain('已產生的連結')
        // 新產生的連結直接顯示 QR Code，可以再按一次收起
        await vi.waitFor(() => expect(wrapper.find('[data-test="invite-qr"]').exists()).toBe(true), { timeout: 3000 })
        expect(wrapper.find('[data-test="invite-qr"] img').attributes('src')).toMatch(/^data:image\/svg\+xml/)
        await wrapper.find('[data-test="show-qr"]').trigger('click')
        expect(wrapper.find('[data-test="invite-qr"]').exists()).toBe(false)
    })

    it('成員看到自己的權限與退出按鈕，看不到邀請區', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.user = { ...me, uid: 'u2' }
        const list = useTripListStore()
        Object.assign(list.trips[0], { role: 'member', canEdit: false, canExpense: true })
        const wrapper = mount(SettingsMembersTab, { global: { stubs, provide: { [SETTINGS_DIALOG_KEY as symbol]: useConfirmModal() } } })
        await flushPromises()
        expect(wrapper.text()).toContain('只能記帳')
        expect(wrapper.text()).toContain('退出這個行程')
        expect(wrapper.find('[data-test="create-invite"]').exists()).toBe(false)
    })
})

describe('旅伴連動', () => {
    it('成員可以選自己是哪位旅伴，別人選走的不能選，也能用自己的名字新增', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.user = { ...me, uid: 'u2', name: '小明' }
        const list = useTripListStore()
        Object.assign(list.trips[0], { role: 'member', canEdit: false, canExpense: true })
        const { useTripStore } = await import('../../stores/trip')
        useTripStore().travelers = ['我', '阿華']
        liveSync.members[0].traveler = '我'
        const wrapper = mount(SettingsMembersTab, { global: { stubs, provide: { [SETTINGS_DIALOG_KEY as symbol]: useConfirmModal() } } })
        await flushPromises()
        // 只能改自己的，看不到擁有者那筆的選單
        expect(wrapper.find('[data-test="traveler-select-u1"]').exists()).toBe(false)
        const select = wrapper.find('[data-test="traveler-select-u2"]')
        const opts = select.findAll('option')
        expect(opts.find(o => o.text().startsWith('我'))!.attributes('disabled')).toBeDefined()
        expect(opts.some(o => o.text().includes('用「小明」新增'))).toBe(true)
        await select.setValue('阿華')
        await flushPromises()
        expect(setMemberTraveler).toHaveBeenLastCalledWith('t1', 'u2', { travelerId: '阿華' })
        await select.setValue('__new_self__')
        await flushPromises()
        expect(setMemberTraveler).toHaveBeenLastCalledWith('t1', 'u2', { newName: '小明' })
    })
})

describe('加入後選旅伴', () => {
    it('列出最新旅伴名單，別人選的不能選，選好後存起來', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.user = { ...me, uid: 'u2', name: '小明' }
        const { useTripStore } = await import('../../stores/trip')
        useTripStore().travelers = ['我', '小明', '阿華']
        liveSync.members[0].traveler = '我'
        const { travelerPrompt } = await import('../../services/members')
        travelerPrompt.tripId = 't1'
        const TravelerPickModal = (await import('../TravelerPickModal.vue')).default
        const wrapper = mount(TravelerPickModal, { global: { stubs } })
        await flushPromises()
        const chips = wrapper.findAll('[data-test="traveler-pick"] button')
        expect(chips.find(b => b.text().startsWith('我'))!.attributes('disabled')).toBeDefined()
        // 名字剛好在名單上，預先選好
        expect(chips.find(b => b.text() === '小明')!.attributes('aria-pressed')).toBe('true')
        await wrapper.find('[data-test="traveler-save"]').trigger('click')
        await flushPromises()
        expect(setMemberTraveler).toHaveBeenLastCalledWith('t1', 'u2', { travelerId: '小明' })
        expect(travelerPrompt.tripId).toBe('')
    })

    it('用新名字加入旅伴名單', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.user = { ...me, uid: 'u2', name: '小明' }
        const { useTripStore } = await import('../../stores/trip')
        useTripStore().travelers = ['我']
        const { travelerPrompt } = await import('../../services/members')
        travelerPrompt.tripId = 't1'
        const TravelerPickModal = (await import('../TravelerPickModal.vue')).default
        const wrapper = mount(TravelerPickModal, { global: { stubs } })
        await flushPromises()
        await wrapper.find('[data-test="traveler-new"]').trigger('click')
        await wrapper.find('input[aria-label="你的名字"]').setValue('明明')
        await wrapper.find('[data-test="traveler-save"]').trigger('click')
        await flushPromises()
        expect(setMemberTraveler).toHaveBeenLastCalledWith('t1', 'u2', { newName: '明明' })
    })
})

describe('加入行程視窗', () => {
    const validInvite = () => ({ code: 'abc123', tripId: 't1', tripTitle: '京都', canEdit: false, canExpense: true, createdBy: 'u1', createdByName: 'A', createdAt: '', expiresAt: Date.now() + 86400000, revoked: false })

    it('已經在行程裡（例如自己掃自己的 QR Code）直接打開，不顯示加入畫面', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.user = me
        pendingInvite.code = 'abc123'
        fetchInvite.mockResolvedValue(validInvite())
        isAlreadyIn.mockResolvedValueOnce(true)
        joinTrip.mockClear()
        const wrapper = mount(JoinTripModal, { global: { stubs } })
        await flushPromises()
        expect(joinTrip).toHaveBeenCalledWith('abc123', undefined)
        expect(pendingInvite.code).toBe('')
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    })

    it('在加入視窗按登入，登入回來後自動加入', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.ready = true
        auth.user = null
        pendingInvite.code = 'abc123'
        fetchInvite.mockResolvedValue(validInvite())
        joinTrip.mockClear()
        const signIn = vi.spyOn(auth, 'signInWithGoogle').mockResolvedValue(undefined)
        const wrapper = mount(JoinTripModal, { global: { stubs } })
        await wrapper.find('button.w-full').trigger('click')
        expect(signIn).toHaveBeenCalled()
        auth.user = { ...me, uid: 'u9' }
        await flushPromises()
        expect(joinTrip).toHaveBeenCalledWith('abc123', undefined)
        expect(pendingInvite.code).toBe('')
    })

    it('沒登入：邀請可以拿離線版才有那顆按鈕', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.ready = true
        auth.user = null
        pendingInvite.code = 'abc123'
        for (const ok of [true, false]) {
            vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => ({ tripId: 't1', title: '京都', by: 'A' }) })))
            const wrapper = mount(JoinTripModal, { global: { stubs } })
            await flushPromises()
            expect(wrapper.find('[data-test="offline-take"]').exists()).toBe(ok)
            expect(wrapper.text().includes('京都')).toBe(ok)
            wrapper.unmount()
        }
        vi.unstubAllGlobals()
    })

    it('登入後顯示邀請內容，按加入後清掉邀請', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.ready = true
        auth.user = { ...me, uid: 'u2' }
        fetchInvite.mockResolvedValue({ code: 'abc123', tripId: 't1', tripTitle: '京都', canEdit: false, canExpense: true, createdBy: 'u1', createdByName: 'A', createdAt: '', expiresAt: Date.now() + 86400000, revoked: false })
        pendingInvite.code = 'abc123'
        const wrapper = mount(JoinTripModal, { global: { stubs } })
        await flushPromises()
        expect(wrapper.text()).toContain('加入「京都」')
        await wrapper.find('[data-test="join-trip"]').trigger('click')
        await flushPromises()
        expect(joinTrip).toHaveBeenCalledWith('abc123', undefined)
        // 加入後請對方選旅伴
        const { travelerPrompt } = await import('../../services/members')
        expect(travelerPrompt.tripId).toBe('t1')
        expect(pendingInvite.code).toBe('')
    })

    it('過期的邀請顯示原因，不能加入', async () => {
        const auth = useAuthStore()
        auth.configured = true
        auth.ready = true
        auth.user = { ...me, uid: 'u2' }
        fetchInvite.mockResolvedValue({ code: 'old111', tripId: 't1', tripTitle: '京都', canEdit: true, canExpense: true, createdBy: 'u1', createdByName: 'A', createdAt: '', expiresAt: Date.now() - 1000, revoked: false })
        pendingInvite.code = 'old111'
        const wrapper = mount(JoinTripModal, { global: { stubs } })
        await flushPromises()
        expect(wrapper.text()).toContain('已經過期')
        expect(wrapper.find('[data-test="join-trip"]').exists()).toBe(false)
    })
})
