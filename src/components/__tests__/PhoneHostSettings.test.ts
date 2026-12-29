import { afterEach, beforeEach, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import BottomNav from '../BottomNav.vue'
import PhoneHost from '../phone/PhoneHost.vue'
import QuickActions from '../phone/QuickActions.vue'
import { phone } from '../../composables/usePhone'
import { settingsLayer } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'

const S = 10001
const router = () => createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i />' } }] })
const host = () => shallowMount(PhoneHost, { props: { bar: true }, global: { plugins: [router()], stubs: { QuickActions: false } } })
const z = (el: Element) => Number((el as HTMLElement).style.zIndex)

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
afterEach(() => { settingsLayer.value = 0; phone.fan = false; phone.sheet = '' })

it('設定打開時阿琵還在，疊在設定上面、跟導覽列同一層，不蓋住「更多」和確認視窗', async () => {
  const w = host(), nav = shallowMount(BottomNav, { global: { plugins: [router()] } })
  settingsLayer.value = S
  await nextTick()
  expect(z(w.get('[data-test="quick-button"]').element)).toBe(S + 1)
  expect(z(nav.get('nav').element)).toBe(S + 1)
  expect(nav.get('nav').classes()).toContain('grid-cols-[1fr_76px_1fr]')
  await nav.get('[data-tour="more"]').trigger('click')
  expect(z(nav.get('[role="dialog"]').element)).toBeGreaterThan(S + 1)
  w.unmount(); nav.unmount()
})

it('設定裡打開扇形，由下往上是遮罩、導覽列、扇形、阿琵', async () => {
  const w = host(), nav = shallowMount(BottomNav, { global: { plugins: [router()] } })
  settingsLayer.value = S
  phone.fan = true
  await nextTick()
  const layers = [w.get('.fixed.inset-0').element, nav.get('nav').element, w.get('[data-test="quick-fan"]').element, w.get('[data-test="quick-button"]').element].map(z)
  expect(layers).toEqual([S + 1, S + 2, S + 3, S + 4])
  w.unmount(); nav.unmount()
})

it('設定裡按「自訂」，設定先關掉', async () => {
  const store = useTripStore(), w = host()
  store.setSettingsOpen(true)
  phone.fan = true
  await nextTick()
  await w.get('[data-test="quick-custom"]').trigger('click')
  expect(store.isSettingsOpen).toBe(false)
  expect(phone.sheet).toBe('custom')
  w.unmount()
})

it('換到沒有底部選單的頁面，扇形一起收', async () => {
  const w = host()
  phone.fan = true
  await w.setProps({ bar: false })
  expect(w.findComponent(QuickActions).exists()).toBe(false)
  expect(phone.fan).toBe(false)
  w.unmount()
})
