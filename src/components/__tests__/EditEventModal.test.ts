import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useTripStore } from '../../stores/trip'
import EditEventModal from '../EditEventModal.vue'
import TransportSegmentEditor from '../event-edit/TransportSegmentEditor.vue'
import type { Event } from '../../stores/types'

vi.mock('../../services/eventAi', () => ({
    generateEventGuide: vi.fn(),
    suggestEventTransport: vi.fn()
}))
import { suggestEventTransport } from '../../services/eventAi'

const ev = (o: Partial<Event>): Event => ({ title: '', location: '', category: 'fun', time: '09:00', cost: 0, ...o })

const mountModal = async (props: Record<string, any>) => {
    const wrapper = mount(EditEventModal, {
        props: { isOpen: false, ...props },
        global: {
            stubs: { FontAwesomeIcon: true, 'font-awesome-icon': true, transition: false, LoadingAnimation: true, GuideModal: true }
        },
        attachTo: document.body
    })
    await wrapper.setProps({ isOpen: true })
    return wrapper
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
})

describe('EditEventModal', () => {
    it('新增模式會帶入空白表單與一段交通，儲存時送出表單內容', async () => {
        const wrapper = await mountModal({ isAdding: true })
        expect(wrapper.text()).toContain('新增行程')
        expect(wrapper.findAllComponents(TransportSegmentEditor)).toHaveLength(1)

        await wrapper.find('input[placeholder="行程名稱"]').setValue('太宰府')
        await wrapper.findAll('button').find(b => b.text().startsWith('儲存'))!.trigger('click')

        const saved = wrapper.emitted('save')![0][0] as Event
        expect(saved).toMatchObject({ title: '太宰府', category: 'fun', currency: 'JPY' })
    })

    it('交通類別儲存時預算等於所有車資加總', async () => {
        const wrapper = await mountModal({
            initialData: ev({ id: 'a', category: 'transport', transports: [{ type: 'public', cost: 260 }, { type: 'taxi', cost: 1500 }] })
        })
        await wrapper.findAll('button').find(b => b.text().startsWith('儲存'))!.trigger('click')
        expect((wrapper.emitted('save')![0][0] as Event).cost).toBe(1760)
    })

    it('修改抵達時間後依停留時間自動算出離開時間', async () => {
        const wrapper = await mountModal({ initialData: ev({ id: 'a', time: '09:00', duration: 90 }) })
        const timeInputs = wrapper.findAll('input[type="time"]')
        await timeInputs[0].setValue('10:00')
        await timeInputs[0].trigger('change')
        expect((timeInputs[1].element as HTMLInputElement).value).toBe('11:30')
    })

    it('刪除前面的交通段後，後面的卡片顯示正確資料', async () => {
        const wrapper = await mountModal({
            initialData: ev({ id: 'a', transports: [{ type: 'walk', note: '第一段' }, { type: 'public', note: '第二段' }] })
        })
        const first = wrapper.findAllComponents(TransportSegmentEditor)[0]
        first.vm.$emit('remove')
        await flushPromises()
        const editors = wrapper.findAllComponents(TransportSegmentEditor)
        expect(editors).toHaveLength(1)
        expect((editors[0].find('input[placeholder^="e.g. 需轉車"]').element as HTMLInputElement).value).toBe('第二段')
    })

    it('AI 推薦交通會依上一站呼叫並套用結果', async () => {
        const store = useTripStore()
        store.settings.aiSettings = { apiKey: 'k', model: 'm' }
        store.insertEvent(0, ev({ id: 'p', location: '博多駅', time: '09:00', endTime: '09:30' }))
        vi.mocked(suggestEventTransport).mockResolvedValue({
            segments: [{ type: 'public', dep: '09:40', duration: 20, line: '機場線' }],
            reasoning: '最快'
        })

        const wrapper = await mountModal({ isAdding: true, dayIndex: 0 })
        await wrapper.find('input[placeholder="地點描述 (e.g. 博多駅)"]').setValue('福岡機場')
        wrapper.findComponent(TransportSegmentEditor).vm.$emit('suggest')
        await flushPromises()

        expect(suggestEventTransport).toHaveBeenCalledWith(
            expect.objectContaining({ apiKey: 'k' }),
            { fromLocation: '博多駅', fromTime: '09:30', toLocation: '福岡機場', toTime: '', place: 'Japan' }
        )
        expect(wrapper.text()).toContain('最快')
        await wrapper.findAll('button').find(b => b.text().startsWith('儲存'))!.trigger('click')
        expect((wrapper.emitted('save')![0][0] as Event).transports).toEqual([
            expect.objectContaining({ type: 'public', dep: '09:40', arr: '10:00', line: '機場線' })
        ])
    })

    it('預訂：住宿預設展開，標已訂填確認碼；改回不用訂會清掉', async () => {
        const save = async (w: Awaited<ReturnType<typeof mountModal>>) => {
            await w.findAll('button').find(b => b.text().startsWith('儲存'))!.trigger('click')
            const all = w.emitted('save')!
            return all[all.length - 1][0] as Event
        }
        const w = await mountModal({ initialData: ev({ id: 'h', title: '飯店', category: 'stay' }) })
        expect(w.find('[data-test="booking-open"]').exists()).toBe(false)
        await w.find('[data-test="booking-status-booked"]').trigger('click')
        await w.find('[data-test="booking-code"]').setValue('  HKT-1 ')
        await w.find('[data-test="booking-cancel"]').setValue('2027-01-01')
        expect((await save(w)).booking).toEqual({ status: 'booked', code: 'HKT-1', freeCancelUntil: '2027-01-01' })
        await w.find('[data-test="booking-status-none"]').trigger('click')
        const cleared = await save(w)
        expect('booking' in cleared && cleared.booking === undefined).toBe(true)

        // 一般景點預設收起來，要用再打開；待訂可以填截止日
        const w2 = await mountModal({ initialData: ev({ id: 'f', title: '拉麵', category: 'food' }) })
        await w2.find('[data-test="booking-open"]').trigger('click')
        await w2.find('[data-test="booking-status-todo"]').trigger('click')
        await w2.find('[data-test="booking-deadline"]').setValue('2026-12-28')
        expect((await save(w2)).booking).toEqual({ status: 'todo', deadline: '2026-12-28' })
    })
})
