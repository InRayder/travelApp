import { beforeEach, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import MapLegCard from '../tablet/MapLegCard.vue'
import type { Event } from '../../stores/types'

const events = [
  { title: '機場', category: 'flight' },
  { title: '飯店', category: 'stay', transports: [{ type: 'public', line: '機場線', dep: '11:40', arr: '11:46' }, { type: 'walk', dep: '11:46', arr: '11:55' }] },
  { title: '拉麵', category: 'food' },
] as unknown as Event[]
const card = (focus: { stop: number } | { leg: number }) => mount(MapLegCard, { props: { events, focus }, global: { stubs: { 'font-awesome-icon': true } } })

beforeEach(() => setActivePinia(createPinia()))

it('點站：列出前後兩段，沒填的寫還沒設定；點一列就看那一段', async () => {
  const w = card({ stop: 1 })
  expect(w.text()).toContain('機場線 等 2 段・15 分')
  expect(w.text()).toContain('11:40→11:55')
  expect(w.text()).toContain('還沒設定怎麼去')
  await w.findAll('button')[1].trigger('click')
  expect(w.emitted('leg')).toEqual([[2]])
})

it('第一站只有往下一站，最後一站只有從上一站', () => {
  expect(card({ stop: 0 }).findAll('button')).toHaveLength(2)
  expect(card({ stop: 2 }).findAll('button')).toHaveLength(2)
})

it('點線：車站是猜的要寫出來', () => {
  const w = mount(MapLegCard, { props: { events, focus: { leg: 1 }, notes: { 1: '機場線 福岡空港 → 博多（車站照距離推測）' } }, global: { stubs: { 'font-awesome-icon': true } } })
  expect(w.get('[data-test=leg-note]').text()).toContain('照距離推測')
})

it('點線：寫兩頭是哪站，列出每一步', () => {
  const w = card({ leg: 1 })
  expect(w.text()).toContain('機場')
  expect(w.text()).toContain('飯店')
  expect(w.findAll('[data-test=leg-lines] li')).toHaveLength(2)
})
