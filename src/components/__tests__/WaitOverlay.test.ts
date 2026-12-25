import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import WaitOverlay from '../WaitOverlay.vue'
import { currentWait, leaveWait, startWait, withWait } from '../../composables/useWait'

const box = () => document.querySelector<HTMLElement>('[data-test="wait-overlay"]')
const tick = async (ms: number) => { vi.advanceTimersByTime(ms); await nextTick() }
let w: ReturnType<typeof mount>

beforeEach(() => {
    vi.useFakeTimers()
    w = mount(WaitOverlay, { global: { stubs: { FlightScene: true } }, attachTo: document.body })
})
afterEach(() => { leaveWait(); w.unmount(); vi.restoreAllMocks(); vi.useRealTimers() })

describe('全畫面等待', () => {
    it('一按就擋住，等一下才看得到畫面；很快就好的不會顯示', async () => {
        const done = startWait('正在上傳行程')
        await nextTick()
        expect(box()?.dataset.visible).toBe('false')
        done()
        await nextTick()
        expect(box()).toBeNull()
        const again = startWait('正在上傳行程')
        await tick(400)
        expect(box()?.dataset.visible).toBe('true')
        expect(box()?.textContent).toContain('正在上傳行程')
        again()
        await tick(100)
        expect(box()).not.toBeNull()
        await tick(700)
        expect(box()).toBeNull()
    })

    it('超過 8 秒可以先離開，事情照樣做完', async () => {
        let finish!: (v: string) => void
        const p = withWait('正在加入行程', () => new Promise<string>(r => { finish = r }))
        await tick(5000)
        expect(document.querySelector('[data-test="wait-leave"]')).toBeNull()
        await tick(3000)
        document.querySelector<HTMLElement>('[data-test="wait-leave"]')!.click()
        await nextTick()
        expect(box()).toBeNull()
        finish('t1')
        expect(await p).toBe('t1')
    })

    it('沒有網路時馬上可以離開', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        startWait('正在儲存')
        await tick(400)
        expect(box()?.textContent).toContain('現在沒有網路')
        expect(document.querySelector('[data-test="wait-leave"]')).not.toBeNull()
    })

    it('等的時候鍵盤也按不到後面', async () => {
        const later = vi.fn()
        document.addEventListener('keydown', later)
        const done = startWait('正在儲存')
        const press = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        expect(press()).toBe(false)
        expect(later).not.toHaveBeenCalled()
        done()
        expect(press()).toBe(true)
        document.removeEventListener('keydown', later)
    })

    it('同時有兩件時，都做完才收起；失敗也會收起', async () => {
        const a = startWait('第一件'), b = startWait('第二件')
        b()
        expect(currentWait.value?.title).toBe('第一件')
        a()
        expect(currentWait.value).toBeNull()
        await expect(withWait('會失敗', () => Promise.reject(new Error('壞了')))).rejects.toThrow('壞了')
        expect(currentWait.value).toBeNull()
    })
})
