import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetWallpaperLink } from '../../services/wallpaperFeed'
import { useAuthStore } from '../../stores/auth'
import WallpaperDaily from '../takeout/WallpaperDaily.vue'

vi.mock('../../services/firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ auth: { currentUser: { getIdToken: async () => 'tok' } } }),
}))
const calls: { action: string; body: any }[] = []
let links: { id: string }[] = []
const t = (n: string) => `[data-test="wallpaper-daily${n}"]`
async function show(user = true) {
    if (user) useAuthStore().user = { uid: 'amy' } as never
    const w = mount(WallpaperDaily, { props: { look: 'collage', size: { w: 1206, h: 2622 } }, global: { stubs: { FontAwesomeIcon: true, ConfirmModal: { props: ['isOpen'], emits: ['confirm'], template: '<button v-if="isOpen" data-test="yes" @click="$emit(\'confirm\')" />' } } } })
    await w.get(t('-open')).trigger('click')
    return w
}

describe('iPhone 每天自動換', () => {
    beforeEach(() => {
        localStorage.clear()
        setActivePinia(createPinia())
        forgetWallpaperLink()
        calls.length = 0
        links = []
        vi.stubGlobal('fetch', async (url: string, init: any) => {
            const action = new URL(url, 'http://x').searchParams.get('action')!, body = JSON.parse(init.body)
            calls.push({ action, body })
            if (action === 'create') { links = [{ id: `f${calls.length}` }]; return { ok: true, json: async () => ({ id: links[0].id, key: `k${calls.length}` }) } }
            if (action === 'revoke') links = []
            return { ok: true, json: async () => ({ links }) }
        })
    })

    it('沒登入先請人登入', async () => {
        const w = await show(false)
        expect(w.find(t('-login')).exists()).toBe(true)
        expect(w.find(t('-create')).exists()).toBe(false)
    })
    it('產生網址後看得到現在會抓到的圖和步驟；換款式會跟著改', async () => {
        const w = await show()
        await w.get(t('-create')).trigger('click')
        await flushPromises()
        expect(calls[0]).toMatchObject({ action: 'create', body: { style: 'collage', w: 1206, h: 2622, renew: false } })
        expect(w.get(t('-now')).attributes('src')).toContain('/api/wallpaper?key=k1')
        expect(w.findAll(`${t('-steps')} li`)).toHaveLength(5)
        await w.setProps({ look: 'railway' })
        await flushPromises()
        expect(calls[calls.length - 1]).toEqual({ action: 'update', body: { id: 'f1', style: 'railway' } })
    })
    it('換一條、停用都要先確認', async () => {
        const w = await show()
        await w.get(t('-create')).trigger('click')
        await flushPromises()
        await w.get(t('-renew')).trigger('click')
        expect(calls.filter(c => c.action === 'create')).toHaveLength(1)
        await w.get('[data-test="yes"]').trigger('click')
        await flushPromises()
        expect(calls.filter(c => c.action === 'create')[1].body.renew).toBe(true)
        await w.get(t('-stop')).trigger('click')
        await w.get('[data-test="yes"]').trigger('click')
        await flushPromises()
        expect(w.find(t('-create')).exists()).toBe(true)
        expect(localStorage.getItem('easy_trip_wallpaper_link_v1')).toBeNull()
    })
})
