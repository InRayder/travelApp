import { describe, it, expect, vi, afterEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useRouteLoading } from '../useRouteLoading'

const page = { render: () => h('i') }
function setup(load: () => Promise<any>) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: page }, { path: '/slow', component: load }] })
    let loading!: ReturnType<typeof useRouteLoading>
    const w = mount(defineComponent({ setup() { loading = useRouteLoading(router); return () => h('i') } }))
    return { router, loading, w }
}
afterEach(() => { vi.useRealTimers() })

describe('換頁載入提示', () => {
    it('等超過一下下才顯示，換好就收掉', async () => {
        vi.useFakeTimers()
        let done!: (v: any) => void
        const { router, loading, w } = setup(() => new Promise(r => { done = r }))
        const nav = router.push('/slow')
        await vi.advanceTimersByTimeAsync(100)
        expect(loading.value).toBe(false)
        await vi.advanceTimersByTimeAsync(100)
        expect(loading.value).toBe(true)
        done(page)
        await nav
        expect(loading.value).toBe(false)
        w.unmount()
    })
    it('頁面下載失敗也會收掉', async () => {
        vi.useFakeTimers()
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        let fail!: (e: Error) => void
        const { router, loading, w } = setup(() => new Promise((_, r) => { fail = r }))
        const nav = router.push('/slow').catch(() => {})
        await vi.advanceTimersByTimeAsync(200)
        expect(loading.value).toBe(true)
        fail(new Error('x'))
        await nav
        expect(loading.value).toBe(false)
        w.unmount()
    })
})
