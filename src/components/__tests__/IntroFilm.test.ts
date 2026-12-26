// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
const music = vi.hoisted(() => ({ unlock: vi.fn(), sync: vi.fn(), mute: vi.fn(), stop: vi.fn(), destroy: vi.fn() }))
const makeMusic = vi.hoisted(() => vi.fn(() => music))
vi.mock('../intro/music', () => ({ makeMusic }))
import IntroFilm from '../intro/IntroFilm.vue'
import { SCENES, TOTAL, coverArt } from '../intro/scenes'
import { useTripStore } from '../../stores/trip'
import { useAuthStore } from '../../stores/auth'

const make = (props = {}) => mount(IntroFilm, { props, global: { stubs: { FontAwesomeIcon: true } } })
let reduce = false

beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    setActivePinia(createPinia())
    reduce = false
    // jsdom 沒有 Web Animations、matchMedia 和播放聲音
    Element.prototype.animate = vi.fn(() => ({ pause: vi.fn(), play: vi.fn(), cancel: vi.fn(), currentTime: 0, playState: 'paused' })) as never
    window.matchMedia = vi.fn((q: string) => ({ matches: reduce && q.includes('reduced-motion') })) as never
    vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())

describe('開場影片', () => {
    it('每一幕頭尾相接、落在小節上，插圖沒有會撞名的 id，每個動作都找得到對象', () => {
        let t = 0
        for (const s of SCENES) {
            expect(s.t, s.id).toBe(t)
            expect(s.d % 2, s.id).toBe(0)
            expect(s.key, s.id).toBeLessThan(s.d)
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
            svg.innerHTML = s.art()
            // 貼紙的裁切要用 id：同一頁再畫一次也不能重複
            const ids = (x: string) => [...x.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
            const both = [...ids(svg.innerHTML), ...ids(s.art())]
            expect(new Set(both).size, s.id).toBe(both.length)
            expect(svg.innerHTML, s.id).not.toMatch(/undefined|NaN/)
            for (const [q] of s.moves) expect(svg.querySelector(q), `${s.id} ${q}`).toBeTruthy()
            t += s.d
        }
        expect(t).toBe(TOTAL)
        expect(coverArt()).not.toMatch(/undefined|NaN/)
    })

    it('按「出發」才播、才出聲，略過後問三件事，按進 App 就關掉', async () => {
        const w = make()
        expect(music.unlock).not.toHaveBeenCalled()
        // 要在按下去的當下就啟動，不能等動畫
        w.get('[data-test="intro-go"]').element.dispatchEvent(new MouseEvent('click'))
        expect(music.unlock).toHaveBeenCalledTimes(1)
        expect(music.mute).toHaveBeenLastCalledWith(false)
        expect(w.emitted('started')).toHaveLength(1)
        await vi.advanceTimersByTimeAsync(700)
        expect(w.find('[data-test="intro-go"]').exists()).toBe(false)
        expect(w.get('[data-test="intro-mute"]').attributes('aria-label')).toBe('靜音')
        await w.get('[data-test="intro-skip"]').trigger('click')
        expect(w.text()).toContain('出發前')
        await w.get('[data-test="intro-enter"]').trigger('click')
        expect(w.emitted('close')).toEqual([[]])
        w.unmount()
    })

    it('靜音看：一開始就是靜音', async () => {
        const w = make()
        await w.get('[data-test="intro-quiet"]').trigger('click')
        expect(music.mute).toHaveBeenLastCalledWith(true)
        await vi.advanceTimersByTimeAsync(700)
        expect(w.get('[data-test="intro-mute"]').attributes('aria-label')).toBe('打開聲音')
        await w.get('[data-test="intro-mute"]').trigger('click')
        expect(music.mute).toHaveBeenLastCalledWith(false)
        w.unmount()
    })

    it('最後一幕的按鈕往下一步；重看時直接關掉，不再問', async () => {
        for (const replay of [false, true]) {
            const w = make({ replay })
            await w.get('[data-test="intro-go"]').trigger('click')
            await vi.advanceTimersByTimeAsync(700)
            await w.get('[data-test="intro-start"]').trigger('click')
            expect(w.text().includes('出發前')).toBe(!replay)
            expect(!!w.emitted('close')).toBe(replay)
            w.unmount()
        }
    })

    it('三件事：沒開雲端就不問登入；開通 AI 會打開設定；不能直接安裝時給步驟', async () => {
        const w = make()
        await w.get('[data-test="intro-go"]').trigger('click')
        await vi.advanceTimersByTimeAsync(700)
        await w.get('[data-test="intro-skip"]').trigger('click')
        expect(w.text()).toContain('兩件事')
        useAuthStore().configured = true
        await w.vm.$nextTick()
        expect(w.text()).toContain('三件事')
        await w.get('[data-test="intro-install"]').trigger('click')
        expect(w.text()).toContain('加入主畫面')
        await w.get('[data-test="intro-ai"]').trigger('click')
        expect(w.emitted('close')).toEqual([['ai']])
        w.unmount()
    })

    it('開了「減少動態效果」：沒有聲音，自己一張一張翻', async () => {
        reduce = true
        const w = make()
        expect(w.find('[data-test="intro-quiet"]').exists()).toBe(false)
        await w.get('[data-test="intro-go"]').trigger('click')
        for (let i = 1; i < SCENES.length; i++) await w.get('[data-test="intro-next"]').trigger('click')
        expect(w.find('[data-test="intro-next"]').exists()).toBe(false)
        expect(makeMusic).not.toHaveBeenCalled()
        w.unmount()
    })

    it('只自動出現一次；開始播就算看過，設定裡重看是重看模式', () => {
        const store = useTripStore()
        store.checkOnboarding()
        expect([store.isOnboardingOpen, store.onboardingReplay]).toEqual([true, false])
        store.markOnboardingSeen()
        store.isOnboardingOpen = false
        store.checkOnboarding()
        expect(store.isOnboardingOpen).toBe(false)
        store.openOnboarding()
        expect([store.isOnboardingOpen, store.onboardingReplay]).toEqual([true, true])
    })
})
