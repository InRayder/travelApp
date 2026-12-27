import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Event } from '../../stores/types'

vi.mock('../../utils/mapTiles', () => ({ addBaseLayers: () => [], replaceBaseLayers: () => [] }))
vi.mock('../../utils/metroLayer', () => ({ addMetroLayer: () => ({ hasRide: () => {} }) }))
import TripMap from '../tablet/TripMap.vue'

const events = [[33.58, 130.45], [33.59, 130.43], [33.6, 130.4], [33.61, 130.38]].map(([lat, lng], i) => ({ id: `e${i}`, title: `站${i}`, category: 'fun', lat, lng })) as unknown as Event[]

beforeEach(() => {
  setActivePinia(createPinia())
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
})

async function open() {
  const w = mount(TripMap, { props: { events, selectedIndex: 0 }, attachTo: document.body, global: { stubs: { 'font-awesome-icon': true } } })
  await flushPromises()
  const pins = () => w.findAll('.trip-map-pin-wrap').map(p => (p.element as HTMLElement).style.opacity)
  const faded = () => pins().map(o => !!o && Number(o) < 1)
  return { w, faded }
}
const card = '[data-test=map-leg-card]'

it('點站亮前後的站，再點一次恢復', async () => {
  const { w, faded } = await open()
  await w.findAll('.trip-map-pin-wrap')[1].trigger('click')
  await flushPromises()
  expect(faded()).toEqual([false, false, false, true])
  expect(w.find(card).exists()).toBe(true)
  await w.findAll('.trip-map-pin-wrap')[1].trigger('click')
  await flushPromises()
  expect(faded()).toEqual([false, false, false, false])
  expect(w.find(card).exists()).toBe(false)
  expect(w.emitted('select')).toEqual([[1, true], [1, false]])
})

it('看站的時候從小卡點一段，只亮兩頭；換選別站就跟著換', async () => {
  const { w, faded } = await open()
  await w.findAll('.trip-map-pin-wrap')[1].trigger('click')
  await flushPromises()
  await w.findAll(`${card} button`)[1].trigger('click')
  await flushPromises()
  expect(w.emitted('leg')!.slice(-1)[0]).toEqual([2])
  expect(faded()).toEqual([true, false, false, true])
  await w.setProps({ selectedIndex: 3 })
  await flushPromises()
  expect(faded()).toEqual([true, true, false, false])
})

it('外面已經有詳細卡時，點站不再多放一張，點線才放', async () => {
  const { w } = await open()
  await w.setProps({ ownStopCard: true })
  await w.findAll('.trip-map-pin-wrap')[2].trigger('click')
  await flushPromises()
  expect(w.find(card).exists()).toBe(false)
})
