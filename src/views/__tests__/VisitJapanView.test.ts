import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { useTripStore } from '../../stores/trip'
import { vjwMine } from '../../services/visitJapan'
import VisitJapanView from '../VisitJapanView.vue'

const open = () => mount(VisitJapanView, { global: { stubs: { 'font-awesome-icon': true, RouterLink: true } } })
const T = (s: string) => `[data-test="${s}"]`
let store: ReturnType<typeof useTripStore>
beforeEach(() => {
    localStorage.clear()
    vjwMine.value = { city: '', stays: {} }
    setActivePinia(createPinia())
    store = useTripStore()
    store.$patch(JSON.parse(JSON.stringify(EXAMPLE_TRIP)))
    store.days.forEach((d, i) => d.events.forEach((e, n) => { e.id = `${i}-${n}` }))
})

describe('入境日本', () => {
    it('航班照格式排好，複製的是要貼的字，複製過看得出來', async () => {
        const writeText = vi.fn(async () => {})
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
        const w = open()
        expect(w.find(T('vjw-date')).text()).toContain('2027/01/04')
        await w.find(`${T('vjw-airline')} button`).trigger('click')
        await flushPromises()
        expect(writeText).toHaveBeenCalledWith('IT')
        expect(w.find(T('vjw-airline')).text()).toContain('複製過')
        expect(w.find(T('vjw-number')).text()).toContain('720')
    })
    it('住宿補一次就存進行程；換了地點要重填', async () => {
        const w = open()
        await w.find(T('vjw-in-addr')).setValue('Hakataekihigashi 1-2-3, 812-0013')
        await w.find(T('vjw-form')).trigger('submit')
        expect(w.find(T('vjw-issue')).text()).toContain('飯店名稱')
        await w.find(T('vjw-in-name')).setValue('Hotel Hakata')
        await w.find(T('vjw-in-tel')).setValue('+81 92-123-4567')
        await w.find(T('vjw-form')).trigger('submit')
        const stay = store.days[0].events.find(e => e.category === 'stay')!
        expect(stay.entry).toEqual({ zip: '8120013', addr: 'HAKATAEKIHIGASHI 1-2-3', name: 'HOTEL HAKATA', tel: '0921234567' })
        expect(w.find(T('vjw-tel')).text()).toContain('0921234567')
        store.updateEvent(0, stay.id!, { location: '天神' })
        expect(store.days[0].events.find(e => e.id === stay.id)!.entry).toBeUndefined()
    })
    it('不能改行程的人，只存在自己的裝置', async () => {
        vi.spyOn(store, 'canEditTrip', 'get').mockReturnValue(false)
        const w = open()
        for (const [k, v] of Object.entries({ addr: 'HAKATA 1-2', zip: '8120013', name: 'HOTEL', tel: '0921234567' })) await w.find(T(`vjw-in-${k}`)).setValue(v)
        await w.find(T('vjw-form')).trigger('submit')
        expect(store.days[0].events.some(e => e.entry)).toBe(false)
        expect(Object.values(vjwMine.value.stays)).toHaveLength(1)
        expect(w.find(T('vjw-hotel')).text()).toContain('HOTEL')
    })
    it('填好後清單打勾；目的地不是日本就說明', async () => {
        const w = open()
        await w.find(T('vjw-done')).trigger('click')
        expect(store.checklists[0].items.find(i => i.id === 'p2')!.checked).toBe(true)
        store.settings.destination = { id: 'kr', country: '韓國', language: 'ko-KR', languageName: '韓語' }
        await flushPromises()
        expect(w.find(T('vjw-not-jp')).exists()).toBe(true)
        expect(w.find(T('vjw-open')).exists()).toBe(false)
    })
})
