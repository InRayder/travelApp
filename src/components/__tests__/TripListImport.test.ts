import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { listImportOpen, openListImport } from '../../composables/useListImport'
import { useTripStore } from '../../stores/trip'
import TripListImport from '../plan/TripListImport.vue'

enableAutoUnmount(afterEach)
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); listImportOpen.value = false })

const pin = (name: string, lat: number, lng: number) => `${name},,"https://www.google.com/maps/search/${lat},${lng}",,\n`

it('加進備案：太遠的、行程裡已經有的先不加，可以復原', async () => {
    const store = useTripStore()
    store.days = [{ dateStr: '1/4', events: [{ id: 'x', title: '運河城', location: '運河城', category: 'shop', time: '12:00', cost: 0, lat: 33.59, lng: 130.411 }, { id: 'k', title: '熊本城', location: '', category: 'fun', time: '15:00', cost: 0, lat: 32.806, lng: 130.705 }] }]
    store.backups = [{ id: 'b', title: '原本的備案', location: '', category: 'fun', time: '10:00', cost: 0 }]
    const w = mount(TripListImport, { global: { stubs: { 'font-awesome-icon': true, transition: false } } })
    const el = (n: string) => w.find(`[data-test="${n}"]`)
    openListImport()
    await flushPromises()
    const input = el('plan-import-file')
    Object.defineProperty(input.element, 'files', { value: [new File([pin('運河城', 33.6, 130.41) + pin('拉麵甲', 33.58, 130.39) + pin('熊本拉麵', 32.8, 130.7) + pin('東京的店', 35.68, 139.76)], '九州.csv')], configurable: true })
    await input.trigger('change')
    await vi.waitFor(() => { if (!el('plan-import-add').exists()) throw new Error('還在讀') })
    expect(el('plan-import-city').exists()).toBe(false)
    expect(el('plan-import-far').text()).toContain('東京的店')
    expect(w.text()).toContain('這趟已經有了')
    expect(el('plan-import-add').text()).toBe('2 個全部加進備案')
    await el('plan-import-add').trigger('click')
    expect(store.backups.map(b => b.title)).toEqual(['原本的備案', '拉麵甲', '熊本拉麵'])
    expect(store.backups[1]).toMatchObject({ category: 'food', lat: 33.58 })
    expect(el('list-import-done').text()).toContain('2 個')
    await el('list-import-undo').trigger('click')
    expect(store.backups.map(b => b.title)).toEqual(['原本的備案'])
})
