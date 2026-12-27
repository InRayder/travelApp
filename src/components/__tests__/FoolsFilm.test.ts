// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import FoolsFilm from '../fools/FoolsFilm.vue'
import { markFoolsSeen, shouldPlayFools, type FoolsContext } from '../../utils/fools'

const APRIL = new Date(2027, 3, 1, 9)
const ctx = (over: Partial<FoolsContext> = {}): FoolsContext =>
    ({ now: APRIL, pathname: '/', search: '', phase: 'before', busy: false, online: true, reducedMotion: false, ...over })
const make = () => mount(FoolsFilm, { global: { stubs: { FontAwesomeIcon: true } } })

beforeEach(() => {
    localStorage.clear()
    // jsdom 不會播影片
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
    HTMLMediaElement.prototype.pause = vi.fn()
})

describe('愚人節影片：什麼時候播', () => {
    it('只有 4 月 1 日，一年一次，隔年再出現', () => {
        expect(shouldPlayFools(ctx())).toBe(true)
        expect(shouldPlayFools(ctx({ now: new Date(2027, 2, 31, 23, 59) }))).toBe(false)
        expect(shouldPlayFools(ctx({ now: new Date(2027, 3, 2) }))).toBe(false)
        markFoolsSeen(APRIL)
        expect(shouldPlayFools(ctx())).toBe(false)
        expect(shouldPlayFools(ctx({ now: new Date(2028, 3, 1) }))).toBe(true)
    })

    it.each<[string, Partial<FoolsContext>]>([
        ['開場影片或導覽先出現', { busy: true }],
        ['旅途中', { phase: 'during' }],
        ['離線', { online: false }],
        ['減少動態效果', { reducedMotion: true }],
        ['從捷徑進來', { pathname: '/today', search: '?snap=receipt' }],
        ['從連結進來', { search: '?ai=abc' }]
    ])('%s：不播', (_name, over) => expect(shouldPlayFools(ctx(over))).toBe(false))

    it('?fools=1 任何一天都能先看，但不和開場影片疊在一起', () => {
        const july = { now: new Date(2027, 6, 1), search: '?fools=1' }
        expect(shouldPlayFools(ctx(july))).toBe(true)
        expect(shouldPlayFools(ctx({ ...july, busy: true }))).toBe(false)
    })
})

describe('愚人節影片：畫面', () => {
    it('按「開始冒險」的當下就播、有聲音；播完說明沒有改版，再回 App', async () => {
        const w = make()
        expect(w.emitted('started')).toBeUndefined()
        w.get('[data-test="fools-go"]').trigger('click')
        expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
        await w.vm.$nextTick()
        expect((w.get('video').element as HTMLVideoElement).muted).toBe(false)
        expect(w.emitted('started')).toHaveLength(1)
        await w.get('video').trigger('ended')
        expect(w.get('[data-test="fools-end"]').text()).toContain('App 沒有改版')
        expect(w.find('video').exists()).toBe(false)
        await w.get('[data-test="fools-back"]').trigger('click')
        expect(w.emitted('close')).toHaveLength(1)
    })

    it.each(['skip', 'error'])('%s 也會看到說明，不會以為真的改版', async how => {
        const w = make()
        await w.get('[data-test="fools-quiet"]').trigger('click')
        expect((w.get('video').element as HTMLVideoElement).muted).toBe(true)
        if (how === 'skip') await w.get('[data-test="fools-skip"]').trigger('click')
        else await w.get('video').trigger('error')
        expect(w.find('[data-test="fools-end"]').exists()).toBe(true)
    })

    it('直接進 App：算看過，馬上關掉', async () => {
        const w = make()
        await w.get('[data-test="fools-close"]').trigger('click')
        expect(w.emitted('started')).toHaveLength(1)
        expect(w.emitted('close')).toHaveLength(1)
    })

    it('直的畫面播直式，橫的播橫式', () => {
        vi.stubGlobal('innerWidth', 390); vi.stubGlobal('innerHeight', 844)
        expect(make().get('video').attributes('src')).toBe('/fools/portrait.mp4')
        vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 800)
        expect(make().get('video').attributes('src')).toBe('/fools/landscape.mp4')
        vi.unstubAllGlobals()
    })
})
