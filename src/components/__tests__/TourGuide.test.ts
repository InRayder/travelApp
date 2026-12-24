// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { reactive } from 'vue'

const route = reactive({ path: '/help' })
const push = vi.fn(async (p: string) => { route.path = p })
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push }) }))
import TourGuide from '../tour/TourGuide.vue'
import { TOUR_STEPS } from '../tour/steps'
import { placeCard } from '../tour/place'
import { useTripStore } from '../../stores/trip'

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith('.vue') ? [join(dir, f.name)] : [])

let spots: HTMLElement[] = []
const put = (...names: string[]) => names.forEach(n => {
    const el = document.createElement('button')
    el.dataset.tour = n
    el.getBoundingClientRect = () => ({ left: 100, top: 100, right: 200, bottom: 140, width: 100, height: 40, x: 100, y: 100 }) as DOMRect
    document.body.append(el)
    spots.push(el)
})
const settle = async () => { await vi.advanceTimersByTimeAsync(2500); await flushPromises() }

beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    setActivePinia(createPinia())
    route.path = '/help'
    push.mockClear()
})
afterEach(() => { spots.forEach(e => e.remove()); spots = []; vi.useRealTimers() })

describe('帶我走一圈', () => {
    it('每一步要圈的地方，元件上都有對應的 data-tour', () => {
        const all = files('src').map(f => readFileSync(f, 'utf8')).join('\n')
        for (const s of TOUR_STEPS) for (const n of s.at) {
            if (n.startsWith('nav:')) expect(all).toContain(':data-tour="`nav:${item.to}`"')
            else expect(all, n).toContain(`data-tour="${n}"`)
        }
    })

    it('先問再走；自動換頁，沒有的步驟跳過，上一步照走過的順序回去，走完打開我的行程', async () => {
        put('trip', 'check', 'expense', 'nav:/accounting')
        const clicked = vi.fn()
        spots[0].addEventListener('click', clicked)
        const w = mount(TourGuide, { props: { ask: true } })
        const tap = (clientX: number, clientY: number) => w.get('[data-test="tour"]').element.dispatchEvent(new MouseEvent('click', { clientX, clientY, bubbles: true }))
        const title = () => w.get('[data-test="tour-title"]').text()
        expect(title()).toContain('走一圈')
        expect(push).not.toHaveBeenCalled()
        await w.get('[data-test="tour-next"]').trigger('click'); await settle()
        expect([route.path, title()]).toEqual(['/', '這是你的行程'])
        expect(w.find('[data-test="tour-back"]').exists()).toBe(false)
        expect(w.findAll('.tour-ring')).toHaveLength(1)
        // 點圈起來的地方＝下一步，下面真的按鈕不會被按到
        tap(150, 120); await vi.advanceTimersByTimeAsync(9000)
        expect(title()).toContain('體檢')
        expect(clicked).not.toHaveBeenCalled()
        tap(5, 5); await settle()
        expect(title()).toContain('體檢')
        await w.get('[data-test="tour-next"]').trigger('click'); await vi.advanceTimersByTimeAsync(9000)
        expect([route.path, title()]).toEqual(['/accounting', '花了錢就「記一筆」'])
        expect(w.findAll('.tour-ring')).toHaveLength(2)
        await w.get('[data-test="tour-back"]').trigger('click'); await settle()
        expect([route.path, title()]).toEqual(['/', '排完按一下「體檢」'])
        await w.get('[data-test="tour-next"]').trigger('click'); await vi.advanceTimersByTimeAsync(9000)
        await w.get('[data-test="tour-next"]').trigger('click'); await vi.advanceTimersByTimeAsync(9000)
        expect(title()).toContain('換你出發')
        await w.get('[data-test="tour-next"]').trigger('click')
        expect(w.emitted('close')).toEqual([[true]])
        w.unmount()
    })

    it('只有第一次會自動問；舊用戶、重看影片不會', () => {
        const store = useTripStore()
        store.checkOnboarding()
        store.markOnboardingSeen()
        store.completeOnboarding()
        store.askTour()
        expect(store.tour).toBe('ask')
        // 還沒回答就重新打開 App：接著問
        store.tour = ''
        store.checkOnboarding()
        expect([store.isOnboardingOpen, store.tour]).toEqual([false, 'ask'])
        store.endTour()
        store.openOnboarding(); store.markOnboardingSeen(); store.completeOnboarding(); store.askTour()
        expect(store.tour).toBe('')
        localStorage.removeItem('app_tour_v1')
        store.checkOnboarding(); store.markOnboardingSeen(); store.askTour()
        expect(store.tour).toBe('')
    })

    it('主角太大、旁邊放不下時，寧可蓋到主角一角，也不蓋住下面的導覽按鈕', () => {
        const nav = { x: 6, y: 768, w: 72, h: 66 }
        const p = placeCard([{ x: 8, y: 194, w: 374, h: 316 }, nav], { w: 340, h: 262 }, { w: 390, h: 844 })
        expect(p.y + 262).toBeLessThanOrEqual(nav.y)
        expect(p.y).toBeGreaterThan(400)
    })

    it('說明卡不蓋住圈起來的地方，也不超出畫面', () => {
        const card = { w: 340, h: 250 }
        for (const view of [{ w: 390, h: 844 }, { w: 1280, h: 800 }]) {
            for (const b of [{ x: 10, y: 60, w: 200, h: 40 }, { x: 300, y: view.h - 90, w: 60, h: 60 }, { x: 4, y: 4, w: 80, h: 790 }]) {
                if (view.w < 500 && b.h > 700) continue
                const p = placeCard([b], card, view)
                expect(p.x >= 0 && p.y >= 0 && p.x + card.w <= view.w && p.y + card.h <= view.h).toBe(true)
                expect(p.x < b.x + b.w && b.x < p.x + card.w && p.y < b.y + b.h && b.y < p.y + card.h).toBe(false)
            }
        }
    })
})
