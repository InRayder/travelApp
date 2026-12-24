// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import EmptyDayScene from '../mascot/EmptyDayScene.vue'
import SuitcaseScene from '../mascot/SuitcaseScene.vue'
import PlanningCard from '../mascot/PlanningCard.vue'
import { AP_LOST } from '../mascot/apei'

describe('阿琵登場', () => {
    it('空白的一天：點地圖轉正，文字跟著換，再點轉回去', async () => {
        const w = mount(EmptyDayScene)
        expect(w.text()).toContain('這一天還沒有安排行程')
        await w.get('[data-test="empty-day-map"]').trigger('click')
        expect(w.text()).toContain('原來地圖拿反了')
        await w.get('[data-test="empty-day-map"]').trigger('click')
        expect(w.text()).toContain('這一天還沒有安排行程')
    })
    it('收行李：剩越少蓋子越低，還有一件就留縫，收完才關起來', async () => {
        const w = mount(SuitcaseScene, { props: { left: 4, total: 4 } })
        const lid = () => Number(/translateY\((-?[\d.]+)px/.exec(w.findAll('.move')[1].attributes('style')!)![1])
        const seen = [lid()]
        for (const left of [2, 0]) { await w.setProps({ left }); seen.push(lid()) }
        expect(seen).toEqual([-36, -18, 0])
        await w.setProps({ left: 1, total: 20 })
        expect(lid()).toBeLessThan(-5)
        expect(w.find('.ap-push').exists()).toBe(true)
    })
    it('等 AI：每天一張票，狀態不只靠顏色；提示輪流換', async () => {
        vi.useFakeTimers()
        const w = mount(PlanningCard, { props: { busy: true, title: '探路', notes: ['一', '二'], days: [{ day: 1, state: 'done' }, { day: 2, state: 'error' }, { day: 3, state: 'wait' }] } })
        expect(w.get('[data-test="planning-day-1"]').text()).toContain('排好了')
        expect(w.get('[data-test="planning-day-2"]').text()).toContain('沒排成功')
        expect(w.get('[data-test="planning-note"]').text()).toBe('一')
        await vi.advanceTimersByTimeAsync(5000)
        expect(w.get('[data-test="planning-note"]').text()).toBe('二')
        w.unmount()
        vi.useRealTimers()
    })
    it('圖裡沒有會跟別張撞名的 id', () => { expect(AP_LOST).not.toMatch(/\sid=/) })
})
