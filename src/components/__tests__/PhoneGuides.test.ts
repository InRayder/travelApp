import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { phone } from '../../composables/usePhone'
import { ideaPool } from '../../services/ideaPool'
import { useTripStore } from '../../stores/trip'
import type { Event, Guide } from '../../stores/types'
import GuideDetail from '../phone/guides/GuideDetail.vue'
import PhoneGuides from '../phone/guides/PhoneGuides.vue'

const push = vi.fn(), search = vi.fn(), suggest = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ push }) }))
vi.mock('../../services/placeSearch', async o => ({ ...await o<object>(), searchPlaces: (...a: unknown[]) => search(...a) }))
vi.mock('../../services/aiService', async o => ({ ...await o<object>(), suggestItineraryPlacement: (...a: unknown[]) => suggest(...a) }))
enableAutoUnmount(afterEach)

const guide = (id: string, x: Partial<Guide> = {}): Guide => ({ id, color: '', icon: '', desc: '介紹', tags: [], highlights: [], tips: '', location: { name: '' }, status: 'want_to_go', ...x }) as Guide
const ev = (id: string, x: Partial<Event> = {}): Event => ({ id, title: id, location: '', category: 'fun', time: '12:00', cost: 0, ...x })
const stubs = { 'font-awesome-icon': true, GuideMap: true, TripSwitcherModal: true, Teleport: true, transition: false }
let store: ReturnType<typeof useTripStore>

beforeEach(() => {
    localStorage.clear(); setActivePinia(createPinia()); phone.toast = null; push.mockReset(); search.mockReset(); suggest.mockReset()
    store = useTripStore()
    store.id = 't1'
    store.days = [
        { dateStr: '1/4 (Mon)', events: [ev('運河城', { lat: 33.5898, lng: 130.4111 })] },
        { dateStr: '1/5 (Tue)', events: [ev('金鱗湖', { linkedGuide: '由布院', lat: 33.2665, lng: 131.369 })] },
    ]
    store.attractionGuides = {
        由布院: guide('g1'), 別府: guide('g2', { location: { name: '大分', coordinates: [33.3157, 131.4744] }, highlights: ['海地獄：鈷藍色', '溫泉布丁'], tips: '有共通券；搭巴士 1 小時' }),
        海之中道: guide('g3', { status: 'planned' }), 太宰府: guide('g4', { status: 'visited' }),
    }
    Object.assign(ideaPool, { tripId: 't1', cloud: false, myId: 'me', votes: { mei: { g3: 'must', g2: 'love' } }, comments: [], names: { mei: '小美' } })
})
const list = () => { const w = mount(PhoneGuides, { props: { past: false }, global: { stubs } }); return { w, el: (n: string) => w.find(`[data-test="${n}"]`), rows: () => w.findAll('[data-test="guide-row"] b').map(b => b.text()) } }

describe('手機攻略清單', () => {
    it('排好了沒看行程，不看手動的狀態；還沒排的照票數', async () => {
        const { w, el, rows } = list()
        expect(rows()).toEqual(['海之中道', '別府'])
        expect(w.text()).toContain('離 1/5 11 公里')
        await el('tab-done').trigger('click')
        expect(rows()).toEqual(['由布院', '太宰府'])
        expect(w.text()).toContain('去過了')
    })
    it('排進某一天：帶位置和連結，復原會整個還回去', async () => {
        const { w, el, rows } = list()
        await w.findAll('[data-test="guide-put"]')[1].trigger('click')
        expect(el('put-1').text()).toContain('最近')
        await el('put-1').trigger('click')
        expect(store.days[1].events[1]).toMatchObject({ title: '別府', linkedGuide: '別府', time: '13:00', lat: 33.3157 })
        expect(store.attractionGuides['別府'].status).toBe('planned')
        expect(rows()).toEqual(['海之中道'])
        phone.toast!.undo!()
        expect(store.days[1].events).toHaveLength(1)
        expect(store.attractionGuides['別府'].status).toBe('want_to_go')
    })
    it('AI 建議按了才問，不會自動用掉次數', async () => {
        store.settings.aiSettings = { apiKey: 'k' } as typeof store.settings.aiSettings
        suggest.mockResolvedValue({ dayIndex: 0, reason: '順路', suggestedTime: '9:30' })
        const { w, el } = list()
        await w.findAll('[data-test="guide-put"]')[1].trigger('click')
        expect(suggest).not.toHaveBeenCalled()
        await el('put-ai').trigger('click')
        await flushPromises()
        expect(el('put-0').text()).toContain('AI 建議')
        await el('put-0').trigger('click')
        expect(store.days[0].events.find(e => e.title === '別府')!.time).toBe('09:30')
    })
    it('找位置：太遠的同名地點不收', async () => {
        const { w, el } = list()
        await w.findAll('[data-test="guide-put"]')[0].trigger('click')
        search.mockResolvedValueOnce([{ name: 'x', address: '', lat: 43, lng: 141 }])
        await el('put-locate').trigger('click')
        await flushPromises()
        expect(store.attractionGuides['海之中道'].location.coordinates).toBeUndefined()
        search.mockResolvedValueOnce([{ name: 'x', address: '', lat: 33.664, lng: 130.364 }])
        await el('put-locate').trigger('click')
        await flushPromises()
        expect(store.attractionGuides['海之中道'].location.coordinates).toEqual([33.664, 130.364])
    })
    it('翻卡：還沒投票的一張一張看，投完那一條就收起來', async () => {
        const { w, el } = list()
        expect(el('open-deck').text()).toContain('2 個地方你還沒投票')
        await el('open-deck').trigger('click')
        for (const b of w.findAll('[data-test="deck-love"]')) await b.trigger('click')
        await flushPromises()
        expect(ideaPool.votes.me).toEqual({ g2: 'love', g3: 'love' })
        await el('deck-close').trigger('click')
        expect(el('open-deck').exists()).toBe(false)
    })
    it('AI 排進行程只給還沒排的；搜尋兩頁一起找', async () => {
        store.settings.aiSettings = { apiKey: 'k' } as typeof store.settings.aiSettings
        const { w, el, rows } = list()
        await el('open-pool-plan').trigger('click')
        expect(w.emitted('plan')).toEqual([[['海之中道', '別府']]])
        await el('guides-find').trigger('click')
        await el('guides-input').setValue('院')
        expect(rows()).toEqual(['由布院'])
    })
})

describe('手機攻略詳細', () => {
    const detail = (guideKey: string) => { const w = mount(GuideDetail, { props: { isOpen: false, guideKey }, global: { stubs } }); return { w, el: (n: string) => w.find(`[data-test="${n}"]`) } }
    it('必做打勾會存；筆記關掉時存', async () => {
        const { w, el } = detail('別府')
        await w.setProps({ isOpen: true })
        await el('must-do').trigger('click')
        expect(store.attractionGuides['別府'].done).toEqual(['海地獄：鈷藍色'])
        await el('detail-note').setValue('冬天去')
        await el('detail-close').trigger('click')
        expect(store.attractionGuides['別府']).toMatchObject({ user_notes: '冬天去', done: ['海地獄：鈷藍色'] })
    })
    it('已經排好的，直接看那一天', async () => {
        const { w, el } = detail('由布院')
        await w.setProps({ isOpen: true })
        expect(el('detail-put').exists()).toBe(false)
        await el('detail-day').trigger('click')
        expect(push).toHaveBeenCalledWith({ path: '/', query: { day: '1', stop: '金鱗湖' } })
    })
})
