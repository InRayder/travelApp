// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
const music = vi.hoisted(() => ({ unlock: vi.fn(), sync: vi.fn(), mute: vi.fn(), stop: vi.fn(), destroy: vi.fn() }))
const makeMusic = vi.hoisted(() => vi.fn(() => music))
vi.mock('../intro/music', () => ({ makeMusic }))
import IntroFilm from '../intro/IntroFilm.vue'
import ReadySheet from '../intro/ReadySheet.vue'
import { LOOP, airportArt, boardRows, makeSky } from '../intro/airport'
import { coverArt } from '../intro/scenes'
import { SCENES, TOTAL } from '../intro/films'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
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

    it('第一次：三個選項和排行程，選了哪個就帶著關掉，不會先出聲', async () => {
        for (const go of ['today', 'expense', 'play', 'look', 'plan']) {
            const w = make()
            expect(w.find('[data-test="intro-go"]').exists()).toBe(false)
            await w.get(`[data-test="first-${go}"]`).trigger('click')
            expect(w.emitted('close')).toEqual([[go]])
            // 換頁要一點時間，不能再按別的
            expect(w.get('[data-test="first-plan"]').attributes('disabled')).toBeDefined()
            w.unmount()
        }
        expect(music.unlock).not.toHaveBeenCalled()
    })

    it('第一次想看影片：按下去當下就出聲，略過或看完回到選項，還能再看一次', async () => {
        const w = make()
        for (const end of ['intro-skip', 'intro-start']) {
            music.unlock.mockClear()
            w.get('[data-test="first-film"]').element.dispatchEvent(new MouseEvent('click'))
            expect(music.unlock).toHaveBeenCalledTimes(1)
            await w.vm.$nextTick()
            expect(w.find('[data-test="first-screen"]').exists()).toBe(false)
            await w.get(`[data-test="${end}"]`).trigger('click')
            expect(w.find('[data-test="first-screen"]').exists()).toBe(true)
        }
        expect(w.emitted('close')).toBeUndefined()
        expect(w.text()).toContain('換你了')
        expect(w.text()).toContain('再看一次影片')
        w.unmount()
    })

    it('已經有行程了：沒開雲端就沒有；貼錯連結會說，也可以登入或回上一頁', async () => {
        const w = make()
        expect(w.find('[data-test="first-have"]').exists()).toBe(false)
        useAuthStore().configured = true
        await w.vm.$nextTick()
        await w.get('[data-test="first-have"]').trigger('click')
        await w.get('[data-test="have-link"]').setValue('https://google.com')
        await w.get('form').trigger('submit')
        expect(w.text()).toContain('這不是「阿琵出發」的連結')
        expect(w.find('[data-test="have-login"]').exists()).toBe(true)
        await w.get('[data-test="have-close"]').trigger('click')
        expect(w.find('[data-test="have-trip"]').exists()).toBe(false)
        w.unmount()
    })

    it('重看：封面是登機證，按「出發」才出聲；靜音看一開始就靜音；看完直接關掉', async () => {
        const w = make({ replay: true })
        expect(w.find('[data-test="first-screen"]').exists()).toBe(false)
        expect(music.unlock).not.toHaveBeenCalled()
        // 要在按下去的當下就啟動，不能等動畫
        w.get('[data-test="intro-go"]').element.dispatchEvent(new MouseEvent('click'))
        expect(music.unlock).toHaveBeenCalledTimes(1)
        expect(music.mute).toHaveBeenLastCalledWith(false)
        await vi.advanceTimersByTimeAsync(700)
        await w.get('[data-test="intro-start"]').trigger('click')
        expect(w.emitted('close')).toEqual([[]])
        w.unmount()
        const q = make({ replay: true })
        await q.get('[data-test="intro-quiet"]').trigger('click')
        expect(music.mute).toHaveBeenLastCalledWith(true)
        await vi.advanceTimersByTimeAsync(700)
        expect(q.get('[data-test="intro-mute"]').attributes('aria-label')).toBe('打開聲音')
        await q.get('[data-test="intro-mute"]').trigger('click')
        expect(music.mute).toHaveBeenLastCalledWith(false)
        q.unmount()
    })

    it('開了「減少動態效果」：第一個畫面不動，影片沒有聲音，自己一張一張翻', async () => {
        reduce = true
        const raf = vi.spyOn(window, 'requestAnimationFrame')
        const w = make()
        await vi.advanceTimersByTimeAsync(3000)
        expect(raf).not.toHaveBeenCalled()
        await w.get('[data-test="first-film"]').trigger('click')
        for (let i = 1; i < SCENES.length; i++) await w.get('[data-test="intro-next"]').trigger('click')
        expect(w.find('[data-test="intro-next"]').exists()).toBe(false)
        expect(makeMusic).not.toHaveBeenCalled()
        w.unmount()
    })

    it('機場的圖每一刻都畫得出來，班表每一格都有字、狀態跟著飛機走', () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.innerHTML = airportArt()
        const sky = makeSky(svg)
        for (let t = 0; t < LOOP * 5; t += .1) { sky(t); expect(svg.innerHTML, String(t)).not.toMatch(/undefined|NaN/) }
        for (let k = 0; k < 40; k++) {
            const rows = boardRows(k, false, 4)
            for (const r of rows) expect(r).toMatch(/^([01]\d|2[0-3]):[0-5]\d.{6}$/)
            expect([rows[0].slice(8), boardRows(k, true, 4)[0].slice(8)]).toEqual(['登機中', '已起飛'])
            // 往上翻一班：第二排變成第一排
            expect(boardRows(k + 1, false, 4)[0].slice(0, 8)).toBe(rows[1].slice(0, 8))
        }
    })

    it('排好才問：沒開雲端只問主畫面；不能直接安裝時給步驟；登入後可以去傳連結', async () => {
        const w = mount(ReadySheet, { global: { stubs: { FontAwesomeIcon: true } } }), auth = useAuthStore()
        expect(w.text()).toContain('做這件事')
        expect(w.text()).not.toContain('旅伴')
        await w.get('[data-test="ready-install"]').trigger('click')
        expect(w.text()).toContain('加入主畫面')
        auth.configured = true
        await w.vm.$nextTick()
        expect(w.text()).toContain('做這兩件事')
        expect(w.find('[data-test="ready-login"]').exists()).toBe(true)
        auth.user = { uid: 'u' } as never
        await w.vm.$nextTick()
        await w.get('[data-test="ready-invite"]').trigger('click')
        await w.get('[data-test="ready-go"]').trigger('click')
        expect(w.emitted('close')).toEqual([['members'], []])
        w.unmount()
    })

    it('選了一個才算看過，之後不會再出現，設定裡重看是重看模式', () => {
        const store = useTripStore(), list = useTripListStore()
        list.loadIndex()
        store.loadData(list.activeTripId)
        store.checkOnboarding()
        expect([store.isOnboardingOpen, store.onboardingReplay]).toEqual([true, false])
        // 還沒選就關掉 App：下次還在
        store.checkOnboarding()
        expect(store.isOnboardingOpen).toBe(true)
        store.completeOnboarding()
        store.checkOnboarding()
        expect(store.isOnboardingOpen).toBe(false)
        store.openOnboarding()
        expect([store.isOnboardingOpen, store.onboardingReplay]).toEqual([true, true])
    })
})
