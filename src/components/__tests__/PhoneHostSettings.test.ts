import { afterEach, beforeEach, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import PhoneHost from '../phone/PhoneHost.vue'
import QuickActions from '../phone/QuickActions.vue'
import { phone } from '../../composables/usePhone'
import { settingsLayer } from '../../composables/useZIndex'

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
afterEach(() => { settingsLayer.value = 0; phone.fan = false })

it('設定打開時阿琵收起來，扇形也一起收，關掉設定就回來', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i />' } }] })
  const w = shallowMount(PhoneHost, { props: { bar: true }, global: { plugins: [router], stubs: { QuickActions: false } } })
  expect(w.findComponent(QuickActions).exists()).toBe(true)
  phone.fan = true
  settingsLayer.value = 10001
  await nextTick()
  expect(w.findComponent(QuickActions).exists()).toBe(false)
  expect(phone.fan).toBe(false)
  settingsLayer.value = 0
  await nextTick()
  expect(w.findComponent(QuickActions).exists()).toBe(true)
  w.unmount()
})
