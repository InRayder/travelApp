import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import BedsideClock from '../bedside/BedsideClock.vue'
import { useTripStore } from '../../stores/trip'

vi.mock('../../services/weather', () => ({ fetchDayWeather: vi.fn(async () => null) }))

const release = vi.fn(async () => {}), request = vi.fn(async () => ({ release }))
const $ = (t: string) => document.querySelector<HTMLElement>(`[data-test="${t}"]`)
let w: ReturnType<typeof mount>
function open(h: number, m: number) {
    vi.setSystemTime(new Date(2026, 0, 6, h, m))
    const store = useTripStore()
    store.startDate = '2026-01-06'
    store.days = [
        { dateStr: '1/6 (二)', events: [{ id: 'a', time: '10:00', title: '門司港', category: 'sightseeing', transports: [{ type: 'express', line: '特急 Sonic', dep: '08:30' }] }] },
        { dateStr: '1/7 (三)', events: [{ id: 'b', time: '09:00', title: '太宰府', category: 'sightseeing' }] },
    ] as never
    w = mount(BedsideClock, { props: { dayIndex: 0 }, global: { stubs: { FontAwesomeIcon: true } }, attachTo: document.body })
}
const pass = async (ms: number) => { await vi.advanceTimersByTimeAsync(ms); await nextTick() }

describe('BedsideClock', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        localStorage.clear()
        setActivePinia(createPinia())
        request.mockClear(); release.mockClear()
        Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
    })
    afterEach(() => { w.unmount(); vi.useRealTimers() })

    it('睡前寫明天的第一站，早上倒數今天的車', async () => {
        open(22, 40)
        expect($('bedside-next')!.textContent).toMatch(/明天.*太宰府/s)
        w.unmount()
        open(7, 10)
        expect($('bedside')!.dataset.scene).toBe('morn')
        expect($('bedside-next')!.textContent).toMatch(/1 小時 20 分後出門.*特急 Sonic.*門司港/s)
    })
    it('30 分鐘後放手讓螢幕關，點一下重新算', async () => {
        open(21, 0)
        await pass(0)
        expect(request).toHaveBeenCalledTimes(1)
        await pass(29 * 60_000)
        expect(release).not.toHaveBeenCalled()
        await pass(2 * 60_000)
        expect(release).toHaveBeenCalledTimes(1)
        $('bedside')!.click()
        await pass(0)
        expect(request).toHaveBeenCalledTimes(2)
    })
    it('整晚亮著：不放手，下次打開也記得', async () => {
        open(21, 0)
        $('bedside-all-night')!.click()
        await pass(60 * 60_000)
        expect(release).not.toHaveBeenCalled()
        expect(localStorage.getItem('easy_trip_bedside_v1')).toBe('all')
    })
    it('半夜只剩時間，點一下亮幾秒，過了 12 點換成今天的行程', async () => {
        open(23, 50)
        await pass(9000)
        expect($('bedside')!.dataset.scene).toBe('deep')
        expect($('bedside-next')).toBeNull()
        await pass(20 * 60_000)
        await w.setProps({ dayIndex: 1 }) // 今天頁過了半夜自己會加一天
        expect($('bedside-time')!.textContent).toBe('0:10')
        $('bedside')!.click()
        await nextTick()
        expect($('bedside-next')!.textContent).toMatch(/太宰府/)
        await pass(9000)
        expect($('bedside')!.dataset.scene).toBe('deep')
    })
    it('手機不肯讓螢幕亮著時會說', async () => {
        request.mockRejectedValueOnce(new Error('low battery'))
        open(21, 0)
        await pass(0)
        expect($('bedside')!.textContent).toContain('省電模式')
    })
    it('按關閉和 Esc 都能離開', async () => {
        open(21, 0)
        $('bedside-close')!.click()
        $('bedside')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        expect(w.emitted('close')).toHaveLength(2)
    })
})
