import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'
import { secret, setSecretOn } from '../../services/secret'
import { allLetters, finishTask, guessSolo, nextLetter, putShot, soloGame, startSolo, startSoloGame, touchSolo } from '../../services/solo'
import { useTripStore } from '../../stores/trip'
import SoloRecap from '../secret/solo/SoloRecap.vue'

const now = new Date(2027, 0, 4, 10), PIC = 'data:image/jpeg;base64,AAAA'
const show = async () => { const w = mount(SoloRecap, { global: { stubs: { 'font-awesome-icon': true, RouterLink: true, AwardSheet: true } } }); await flushPromises(); return w }
beforeEach(async () => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('')))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  setActivePinia(createPinia())
  Object.assign(secret, { tripId: '', kind: '' })
  effectScope().run(startSolo)
  const store = useTripStore()
  store.startDate = '2027-01-04'
  store.days = [{ dateStr: '1/4', events: [] }, { dateStr: '1/5', events: [] }]
  store.travelers = ['x']
  Object.assign(secret, { tripId: 't', uid: 'me', kind: 'local', ready: true, main: null, days: {}, boxes: {}, longs: {}, longVotes: {}, demoDate: '', seen: [] })
  await nextTick()
  await setSecretOn(true)
})

describe('旅程回顧裡的昨天的旅人', () => {
  it('沒玩過、第一晚還沒猜完就不出現；猜完有明信片和補拍的照片；關掉祕密行動就收起來', async () => {
    expect((await show()).find('section').exists()).toBe(false)
    startSoloGame({ name: '小安', mood: 1 }, now)
    nextLetter(now, { id: 'a', title: '神社' })
    touchSolo(g => { Object.assign(g.days[0].l[0], { k: 'shoot', n: 1 }) })
    await putShot('2027-01-04', 0, PIC)
    finishTask(0, now, 2, { pic: true })
    expect((await show()).find('section').exists()).toBe(false)
    allLetters(now)
    guessSolo(now)
    const w = await show()
    expect(w.findAll('[data-test="recap-solo-card"]')).toHaveLength(1)
    expect(w.get('[data-test="recap-solo-shot"]').html()).toContain(PIC)
    // 只有一格還接不成一捲
    expect(w.find('[data-test="recap-solo-film"]').exists()).toBe(false)
    expect(w.text()).toContain('1 天，做了 1 個小挑戰')
    // 還沒走完，郵票先不放
    expect(w.find('[data-test="recap-solo-sheet"]').exists()).toBe(false)
    touchSolo(g => { g.end = g.last })
    expect((await show()).find('[data-test="recap-solo-sheet"]').exists()).toBe(true)
    expect(soloGame.value).not.toBeNull()
    await setSecretOn(false)
    expect((await show()).find('section').exists()).toBe(false)
  })
})
