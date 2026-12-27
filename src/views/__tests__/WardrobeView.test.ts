// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../services/firebase', () => ({ isCloudConfigured: false, firebaseConfig: {}, getFirebase: async () => ({ db: {}, app: {}, auth: {} }) }))

import WardrobeView from '../WardrobeView.vue'
import { collectionState } from '../../services/collection'
import { buyGear, homeLook, homeOutfit, looks, owned, points, removeLook, startWardrobe, wear, wearing } from '../../services/wardrobe'
import { useNotificationStore } from '../../stores/notification'
import type { TripFacts } from '../../utils/collection'

const castles = (n: number): TripFacts => ({ v: 1, title: '城', start: '2026-07-01', end: '2026-07-02', places: Array.from({ length: n }, (_, i) => ({ n: `城 ${i}`, d: '2026-07-01', k: 'castle' })), moves: [], hits: {}, updatedAt: '' })
const open = () => mount(WardrobeView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' }, 'font-awesome-icon': true } } })
const t = (q: string) => `[data-test="${q}"]`

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    collectionState.local = {}
    looks.value.forEach(l => removeLook(l.id))
    wear({ on: { hat: 'bamboo' }, bg: 'sea' })
})

describe('阿琵的衣櫃', () => {
    it('點一件穿上，再點一次脫下，並且存在這台裝置', async () => {
        const w = open()
        await w.find(t('gear-hat:bamboo')).trigger('click')
        expect(wearing.value.on.hat).toBeUndefined()
        await w.find(t('wardrobe-tab-feet')).trigger('click')
        await w.find(t('gear-feet:slip')).trigger('click')
        expect(wearing.value.on).toEqual({ feet: 'slip' })
        expect(JSON.parse(localStorage.getItem('easy_trip_wardrobe_v1:me')!).on).toEqual({ feet: 'slip' })
    })
    it('沒拿到的只能試穿，不會留下來', async () => {
        collectionState.local = { a: castles(2) }
        const w = open()
        await w.find(t('gear-hat:kabuto')).trigger('click')
        expect(w.find(t('wardrobe-trial')).text()).toContain('現在 2 / 3')
        expect(w.find(t('gear-hat:kabuto')).attributes('aria-pressed')).toBe('true')
        expect(w.find(t('wardrobe-save')).exists()).toBe(false)
        expect(wearing.value.on.hat).toBe('bamboo')
        await w.find(t('wardrobe-untry')).trigger('click')
        expect(w.find(t('gear-hat:bamboo')).attributes('aria-pressed')).toBe('true')
    })
    it('收集到的也看得到怎麼拿到', () => {
        collectionState.local = { a: castles(3) }
        const text = open().find(t('gear-hat:kabuto')).text()
        expect(text).toContain('去過 3 座城堡')
        expect(text).toContain('已收集')
    })
    it('存一套、改名字、換回來、刪掉', async () => {
        const w = open()
        await w.find(t('wardrobe-save')).trigger('click')
        await flushPromises()
        await w.find(t('wardrobe-name')).setValue('夏天的海')
        expect(looks.value.map(l => [l.name, l.on, l.bg])).toEqual([['夏天的海', { hat: 'bamboo' }, 'sea']])
        // 一樣的不重複存
        await w.find(t('wardrobe-save')).trigger('click')
        expect(looks.value).toHaveLength(1)
        await w.find(t('wardrobe-clear')).trigger('click')
        expect(wearing.value.on).toEqual({})
        await w.find(t('wardrobe-look')).trigger('click')
        expect(wearing.value.on).toEqual({ hat: 'bamboo' })
        removeLook(looks.value[0].id)
        await flushPromises()
        expect(w.find(t('wardrobe-looks')).exists()).toBe(false)
    })
    it('主畫面的阿琵：沒存過跟著現在穿的，存了就用第一套，也能自己選', async () => {
        const w = open()
        expect(homeOutfit.value).toEqual({ hat: 'bamboo' })
        await w.find(t('wardrobe-save')).trigger('click')
        await w.find(t('wardrobe-clear')).trigger('click')
        await w.find(t('wardrobe-save')).trigger('click')
        await flushPromises()
        expect(homeOutfit.value).toEqual({ hat: 'bamboo' })
        expect(w.findAll(t('wardrobe-look')).map(l => l.find(t('wardrobe-home-mark')).exists())).toEqual([true, false])
        await w.find(t('wardrobe-home')).trigger('click')
        expect(homeLook.value!.name).toBe('穿搭 2')
        expect(homeOutfit.value).toEqual({})
        expect(w.find(t('wardrobe-home')).text()).toBe('在主畫面')
        expect(w.find(t('wardrobe-home')).attributes('disabled')).toBeDefined()
        expect(JSON.parse(localStorage.getItem('easy_trip_wardrobe_v1:me')!).saved.map((l: { home?: boolean }) => l.home)).toEqual([undefined, true])
        // 選的那套刪掉，就回到第一套
        removeLook(homeLook.value!.id)
        expect(homeLook.value!.name).toBe('穿搭 1')
    })
    it('存過之後再換帽子，按一下就存起來並放到主畫面', async () => {
        const w = open()
        await w.find(t('wardrobe-save')).trigger('click')
        wear({ on: { feet: 'slip' } })
        await flushPromises()
        expect(homeOutfit.value).toEqual({ hat: 'bamboo' })
        expect(w.find(t('wardrobe-home')).text()).toBe('放主畫面')
        await w.find(t('wardrobe-home')).trigger('click')
        expect(homeOutfit.value).toEqual({ feet: 'slip' })
        expect(looks.value).toHaveLength(2)
        expect(w.find(t('wardrobe-home')).text()).toBe('在主畫面')
    })
    it('主畫面的背景可以選，記在這台裝置', async () => {
        const w = open()
        await w.find(t('home-back-wardrobe')).trigger('click')
        expect(w.find(t('home-back-wardrobe')).attributes('aria-checked')).toBe('true')
        expect(localStorage.getItem('easy_trip_home_back_v1')).toBe('wardrobe')
        await w.find(t('home-back-weather')).trigger('click')
        expect(w.find(t('home-back-wardrobe')).attributes('aria-checked')).toBe('false')
    })
    it('用點數換：不夠只能試穿，夠了換到就穿上，重新讀也還在', async () => {
        collectionState.local = { a: castles(9) }
        const w = open()
        await w.find(t('wardrobe-tab-neck')).trigger('click')
        await w.find(t('gear-neck:bow')).trigger('click')
        expect(w.find(t('wardrobe-trial')).text()).toContain('還差 1 點')
        expect(w.find(t('wardrobe-buy')).exists()).toBe(false)
        expect(buyGear('neck:bow')).toBe(false)
        collectionState.local = { a: castles(12) }
        await flushPromises()
        expect(w.find(t('wardrobe-trial')).text()).toContain('換了還剩 2 點')
        await w.find(t('wardrobe-buy')).trigger('click')
        expect(wearing.value.on.neck).toBe('bow')
        expect(points.value).toBe(2)
        expect(w.find(t('gear-neck:bow')).text()).toContain('換到了')
        expect(JSON.parse(localStorage.getItem('easy_trip_wardrobe_v1:me')!).buy).toEqual({ 'neck:bow': 10 })
        // 換過的不能再換，特色服裝不能用點數換
        expect(buyGear('neck:bow')).toBe(false)
        expect(buyGear('neck:camera')).toBe(false)
        // 貼紙變少，衣服還在
        collectionState.local = {}
        await flushPromises()
        expect(owned.value.has('neck:bow')).toBe(true)
        expect(points.value).toBe(0)
    })
    it('套裝：沒拿到先試穿整身，拿到後點一下整身換上，再點一次脫下', async () => {
        const ninja = { hat: 'ninjahood', body: 'ninjasuit', back: 'katana', hand: 'shuriken', feet: 'tabi' }
        collectionState.local = { a: castles(4) }
        const w = open()
        await w.find(t('wardrobe-tab-set')).trigger('click')
        await w.find(t('gear-set:ninja')).trigger('click')
        expect(w.find(t('wardrobe-trial')).text()).toContain('現在 4 / 5')
        expect(w.find(t('doll-stage')).attributes('aria-label')).toContain('忍者服')
        expect(wearing.value.on).toEqual({ hat: 'bamboo' })
        await w.find(t('wardrobe-untry')).trigger('click')
        collectionState.local = { a: castles(5) }
        await flushPromises()
        expect(w.find(t('gear-set:ninja')).text()).toContain('新')
        await w.find(t('gear-set:ninja')).trigger('click')
        expect(wearing.value.on).toEqual(ninja)
        expect(w.find(t('gear-set:ninja')).attributes('aria-pressed')).toBe('true')
        await w.find(t('gear-set:ninja')).trigger('click')
        expect(wearing.value.on).toEqual({})
    })
    it('隨便搭只會用到有的', async () => {
        const w = open()
        for (let i = 0; i < 20; i++) {
            await w.find(t('wardrobe-shuffle')).trigger('click')
            for (const [slot, id] of Object.entries(wearing.value.on)) expect(owned.value.has(`${slot}:${id}`)).toBe(true)
            expect(owned.value.has(`bg:${wearing.value.bg}`)).toBe(true)
        }
    })
    it('拿到新裝扮時通知一次，一開始就有的不通知', async () => {
        vi.useFakeTimers()
        startWardrobe()
        await vi.advanceTimersByTimeAsync(3000)
        const notify = useNotificationStore()
        expect(notify.notifications).toHaveLength(0)
        collectionState.local = { a: castles(3) }
        await vi.advanceTimersByTimeAsync(3000)
        expect(notify.notifications.map(n => n.message)).toEqual(['阿琵的衣櫃多了「武士頭盔」'])
        collectionState.local = { a: castles(4) }
        await vi.advanceTimersByTimeAsync(3000)
        expect(notify.notifications).toHaveLength(1)
        vi.useRealTimers()
    })
})
