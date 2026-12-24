import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import KindField from '../kind/KindField.vue'
import KindSheet from '../kind/KindSheet.vue'
import { useTripStore } from '../../stores/trip'
import { kindPrompt, normalizeKinds } from '../../services/kindAi'
import { normalizeDay } from '../../services/tripPlanner'
import { normalizeReplan } from '../../services/replan'
import { normalizePoolPlan } from '../../services/poolPlanner'

const { generateJson } = vi.hoisted(() => ({ generateJson: vi.fn() }))
vi.mock('../../services/geminiClient', async orig => ({ ...(await orig<object>()), generateJson }))
vi.mock('../../composables/useAiAvailable', () => ({ useAiAvailable: () => ({ value: true, __v_isRef: true }) }))

const ev = (id: string, title: string, category = 'fun', extra = {}) => ({ id, title, location: '', category, time: '10:00', cost: 0, ...extra })
const stubs = { 'font-awesome-icon': true, transition: false }

describe('這趟的地點類型', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        generateJson.mockReset()
        useTripStore().days = [
            { dateStr: '1/4', events: [ev('a', '小倉城'), ev('b', '金鱗湖'), ev('c', '湯之坪街道')] },
            { dateStr: '1/5', events: [ev('d', '太宰府天滿宮'), ev('e', '一蘭', 'food'), ev('f', '小倉駅', 'transport'), ev('g', '散步', 'fun', { kind: 'none' })] },
        ] as any
    })
    const open = async () => {
        const w = mount(KindSheet, { props: { isOpen: true }, global: { stubs } })
        await flushPromises()
        return w
    }

    it('依類型分組，看不出來的景點放最後，餐廳和交通不列', async () => {
        const w = await open()
        expect(w.find('[data-test=kind-summary]').text()).toBe('2 種類型，2 站')
        expect(w.findAll('section').map(s => s.attributes('data-test'))).toEqual(['kind-group-shrine', 'kind-group-castle', 'kind-group-unknown', 'kind-group-none'])
        expect(w.find('[data-test=kind-group-unknown]').text()).toContain('金鱗湖')
        expect(w.text()).not.toContain('一蘭')
    })

    it('可以自己改，改回自動判斷會把欄位拿掉', async () => {
        const store = useTripStore()
        const w = await open()
        await w.find('[data-test=kind-edit-a]').trigger('click')
        await w.find('[data-test=kind-view]').trigger('click')
        expect(store.days[0].events[0].kind).toBe('view')
        await w.find('[data-test=kind-edit-a]').trigger('click')
        await w.find('[data-test=kind-auto]').trigger('click')
        expect('kind' in store.days[0].events[0]).toBe(false)
    })

    it('AI 一次分好剩下的，等的時候自己選過的不蓋掉', async () => {
        const store = useTripStore()
        let done: (v: unknown) => void = () => {}
        generateJson.mockReturnValue(new Promise(r => { done = r }))
        const w = await open()
        await w.find('[data-test=kind-ai]').trigger('click')
        store.updateEvent(0, 'b', { kind: 'nature' })
        done({ items: [{ no: 0, kind: 'beach' }, { no: 1, kind: 'oldtown' }] })
        await flushPromises()
        expect(generateJson).toHaveBeenCalledTimes(1)
        expect(store.days[0].events.map(e => e.kind)).toEqual([undefined, 'nature', 'oldtown'])
    })

    it('AI 都說不是時講清楚', async () => {
        generateJson.mockResolvedValue({ items: [{ no: 0, kind: 'none' }, { no: 9, kind: 'castle' }, { no: 1, kind: 'ramen' }] })
        const w = await open()
        await w.find('[data-test=kind-ai]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test=kind-ai-message]').text()).toContain('都不是')
    })
})

describe('編輯一站的地點類型', () => {
    it('平常顯示自動判斷的結果，打開可以改', async () => {
        const w = mount(KindField, { props: { title: '海遊館', category: 'fun' }, global: { stubs } })
        expect(w.text()).toContain('水族館')
        expect(w.text()).toContain('自動判斷')
        await w.setProps({ title: '小倉城' })
        expect(w.text()).toContain('城堡')
        await w.find('[data-test=kind-open]').trigger('click')
        await w.find('[data-test=kind-none]').trigger('click')
        expect(w.emitted('update:modelValue')).toEqual([['none']])
        expect(w.find('[data-test=kind-grid]').exists()).toBe(false)
    })
})

describe('AI 帶回來的類型', () => {
    it('排一天、重排、想去池都會收，亂填的不收', () => {
        const day = normalizeDay({ events: [{ time: '09:00', title: '湯之坪街道', category: 'fun', kind: 'oldtown' }, { time: '10:00', title: '小倉城', category: 'fun', kind: 'castle' }, { time: '11:00', title: '散步', category: 'fun', kind: 'x' }] }, 'JPY')
        expect(day.events.map(e => e.kind)).toEqual(['oldtown', undefined, undefined])
        expect(normalizeReplan({ add: [{ time: '15:00', title: '海之中道', category: 'fun', kind: 'aquarium' }] }, [], 'JPY').events[0].kind).toBe('aquarium')
        const pool = normalizePoolPlan({ placements: [{ id: 0, dayIndex: 0, time: '10:00', category: 'fun', kind: 'port' }] }, [{ key: '博多灣', guide: {}, love: 0, must: 0 } as any], 1)
        expect(pool.placements[0].kind).toBe('port')
    })
    it('提示詞有編號，結果對得回去', () => {
        expect(kindPrompt('日本九州', [{ title: '金鱗湖', location: '由布市' }])).toContain('0. 金鱗湖（由布市）')
        expect(normalizeKinds({ items: [{ no: 1, kind: 'port' }, { no: -1, kind: 'port' }] }, 2)).toEqual([null, 'port'])
    })
})
