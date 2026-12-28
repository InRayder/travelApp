import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { aiSnap } from '../../composables/useAiSnap'
import { showCards } from '../../composables/useShowCards'
import { useStopLinks } from '../phone/useStopLinks'
import type { Day, Event } from '../../stores/types'
import DayPicker from '../phone/DayPicker.vue'
import TodayTools from '../today/TodayTools.vue'

const ai = ref(true), isPhone = ref(true)
vi.mock('../../composables/useAiAvailable', () => ({ useAiAvailable: () => ai }))
vi.mock('../../composables/useLayoutMode', async orig => ({ ...(await orig<object>()), useLayoutMode: () => ({ isPhone }) }))
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); ai.value = true; isPhone.value = true; aiSnap.open = false; showCards.mode = '' })

const global = { stubs: { 'font-awesome-icon': true } }
const show = (p = {}) => mount(TodayTools, { props: { dayIndex: 0, now: new Date(), night: false, eating: false, ...p }, global })
const names = (w: ReturnType<typeof show>) => w.findAll('button').map(b => b.text())

describe('今天頁的小工具', () => {
    it('白天床頭鐘在最後，傍晚以後排第一個；沒有旅伴就沒有約集合', () => {
        expect(names(show())).toEqual(['AI 拍拍', '阿琵抽籤', '東西放哪', '床頭鐘'])
        expect(names(show({ night: true }))[0]).toBe('床頭鐘')
    })

    it('沒有 AI 就沒有拍拍；iPad、電腦的拍拍在便當格裡', () => {
        ai.value = false
        expect(names(show())).not.toContain('AI 拍拍')
        ai.value = true
        isPhone.value = false
        expect(names(show())).not.toContain('AI 拍拍')
    })

    it('要吃飯時先開拍菜單，其他時候先開拍收據', async () => {
        await show({ eating: true }).find('[data-test="today-snap"]').trigger('click')
        expect(aiSnap).toMatchObject({ open: true, mode: 'menu' })
        await show().find('[data-test="today-snap"]').trigger('click')
        expect(aiSnap.mode).toBe('receipt')
    })
})

describe('今天頁點日期', () => {
    const days = [{ dateStr: '1/4 (Mon)', events: [] }, { dateStr: '1/5 (Tue)', events: [] }] as Day[]
    it('旅途中標出今天，別天寫「看行程」；最下面可以換旅行', async () => {
        const w = mount(DayPicker, { props: { isOpen: true, days, current: 1, preview: false }, global })
        expect(w.find('[aria-current="date"]').text()).toContain('今天')
        expect(w.find('[data-test="day-pick-0"]').text()).toContain('看行程')
        await w.find('[data-test="day-pick-0"]').trigger('click')
        await w.find('[data-test="day-pick-trips"]').trigger('click')
        expect(w.emitted('pick')).toEqual([[0]])
        expect(w.emitted('trips')).toHaveLength(1)
    })
})

describe('餐廳站的飲食卡', () => {
    it('只有吃的才有，不用 AI', () => {
        ai.value = false
        const links = useStopLinks(), stop = (category: string) => ({ id: 'a', title: '拉麵', time: '12:00', category }) as Event
        expect(links(stop('fun')).map(l => l.id)).not.toContain('food')
        links(stop('food')).find(l => l.id === 'food')!.act!()
        expect(showCards.mode).toBe('diet')
    })
})
