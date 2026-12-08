import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import EventCard from '../EventCard.vue'
import { aiSnap } from '../../composables/useAiSnap'

const stubs = { 'font-awesome-icon': true }
const ev = (category: string) => ({ id: 'e1', time: '12:00', title: '一蘭拉麵', location: '博多', category, cost: 0, notes: '' })

beforeEach(() => {
    setActivePinia(createPinia())
    aiSnap.open = false
    aiSnap.mode = 'receipt'
})

describe('EventCard 拍菜單入口', () => {
    it('美食卡片有「拍菜單翻譯」，按下打開菜單模式', async () => {
        const w = mount(EventCard, { props: { item: ev('food') as any, index: 0 }, global: { stubs } })
        await w.find('[data-test="event-snap-menu"]').trigger('click')
        expect(aiSnap.open).toBe(true)
        expect(aiSnap.mode).toBe('menu')
    })

    it('非美食卡片不顯示', () => {
        const w = mount(EventCard, { props: { item: ev('fun') as any, index: 0 }, global: { stubs } })
        expect(w.find('[data-test="event-snap-menu"]').exists()).toBe(false)
    })
})
