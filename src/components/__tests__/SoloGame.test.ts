import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick, type EffectScope } from 'vue'
import { secret, setSecretOn } from '../../services/secret'
import { deleteSoloHere, soloArrived, soloBox, soloGame, startSolo } from '../../services/solo'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import SecretStrip from '../secret/SecretStrip.vue'
import SoloGame from '../secret/solo/SoloGame.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/secret', query: {} }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
enableAutoUnmount(afterEach)

const at = (d: number, h: number) => new Date(2027, 0, d, h, 5), stubs = { 'font-awesome-icon': true, teleport: true, SoloEnvelope: { template: '<button data-test="solo-unseal" @click="$emit(\'open\')"></button>' } }
const ev = (id: string, time: string): Event => ({ id, title: id, location: '', category: 'fun', time, cost: 0 })
let scope: EffectScope
/** 換行程。people 幾個人 */
async function trip(id: string, start: number, people = 1) {
  const store = useTripStore()
  store.startDate = `2027-01-0${start}`
  store.days = [0, 1].map(i => ({ dateStr: `1/${start + i}`, events: ['神社', '老街', '夜市'].map((n, k) => ev(`${n}${start + i}`, `1${k}:00`)) }))
  store.travelers = ['x', 'y'].slice(0, people)
  store.travelerNames = { x: '小安', y: '小美' }
  Object.assign(secret, { tripId: id, uid: 'me', kind: 'local', ready: true, main: null, days: {}, boxes: {}, longs: {}, longVotes: {}, demoDate: '', seen: [] })
  await nextTick()
}
beforeEach(async () => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('')))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  setActivePinia(createPinia())
  Object.assign(secret, { tripId: '', kind: '' })
  scope = effectScope()
  scope.run(startSolo)
  await trip('t', 4)
  await setSecretOn(true)
})
afterEach(() => scope.stop())
const T = (w: VueWrapper, t: string) => w.find(`[data-test="${t}"]`), tap = async (w: VueWrapper, t: string) => { await T(w, t).trigger('click'); await flushPromises() }
const page = (now: Date) => mount(SoloGame, { props: { now }, global: { stubs } })
async function start(now: Date) { const w = page(now); await tap(w, 'solo-go'); for (let i = 0; i < 3; i++) await tap(w, 'solo-film-next'); return w }
async function night(now: Date) {
  const w = page(now)
  await tap(w, 'solo-dark')
  const n = soloGame.value!.days.find(d => !d.done)!.q.length
  for (let i = 0; i < n; i++) { const q = soloGame.value!.days.slice(-1)[0].q[i]; for (const o of q.o) if (o !== q.a) await tap(w, `solo-opt-${o}`); await tap(w, 'solo-guess') }
  for (let i = 0; i < n; i++) await tap(w, 'solo-next')
  return w
}

describe('昨天的旅人', () => {
  it('兩天玩到見面：按「到了」收信、跳過、重開還在、寫信給下一趟', async () => {
    const w = await start(at(4, 9))
    expect(T(w, 'solo-dark').exists()).toBe(false)
    soloArrived({ id: '神社4', title: '神社' }, '2027-01-04', at(4, 10))
    expect(soloBox.open).toBe(true)
    // 還沒做完，下一站先不送；同一站也不會收兩封
    soloArrived({ id: '老街4', title: '老街' }, '2027-01-04', at(4, 11))
    expect(soloGame.value!.days[0].l).toHaveLength(1)
    await nextTick()
    await tap(w, 'solo-unseal')
    expect(w.text()).toContain('昨天的旅人')
    await tap(w, 'solo-skip'); await tap(w, 'solo-skip')
    expect(soloGame.value!.days[0].l[0].star).toBe(0)
    soloArrived({ id: '神社4', title: '神社' }, '2027-01-04', at(4, 11))
    expect(soloGame.value!.days[0].l).toHaveLength(1)

    // 重開 App：從這支手機讀回來
    const was = JSON.stringify(soloGame.value)
    scope.stop(); scope = effectScope(); scope.run(startSolo)
    expect(JSON.stringify(soloGame.value)).toBe(was)

    const n1 = await night(at(4, 19))
    expect(T(n1, 'solo-postcard').exists()).toBe(true)
    expect(T(n1, 'solo-go-meet').exists()).toBe(false)
    soloArrived({ id: '神社5', title: '神社' }, '2027-01-05', at(5, 10))
    const n2 = page(at(5, 10))
    await tap(n2, 'solo-unseal'); await tap(n2, 'solo-skip'); await tap(n2, 'solo-skip')
    const e = await night(at(5, 20))
    await tap(e, 'solo-go-meet')
    await T(e, 'solo-bye').setValue('下次記得帶傘')
    await tap(e, 'solo-send'); await tap(e, 'solo-gift')
    expect(T(e, 'solo-sheet').exists()).toBe(true)
    expect(T(e, 'solo-poster').exists()).toBe(true)
    expect(soloGame.value!.end).toBe('2027-01-05')

    // 下一趟：開始玩時收到自己寫的信；刪掉上一趟不影響
    await trip('t2', 7)
    await setSecretOn(true)
    deleteSoloHere('t')
    const b = await start(at(7, 9))
    await tap(b, 'solo-unseal')
    expect(T(b, 'solo-mail').text()).toBe('下次記得帶傘')
    await tap(b, 'solo-mail-ok')
    expect(T(b, 'solo-road').exists()).toBe(true)
    expect(Object.keys(localStorage).filter(k => k.includes('solo')).length).toBe(1)
  })
  it('今天頁那一條：一個人時提醒可以玩；有旅伴、沒開始過就不提；沒打開祕密行動什麼都沒有', async () => {
    const strip = () => mount(SecretStrip, { props: { now: at(4, 9) }, global: { stubs } })
    expect(strip().text()).toContain('昨天的旅人')
    useTripStore().travelers = ['x', 'y']
    expect(strip().text()).not.toContain('昨天的旅人')
    await setSecretOn(false)
    expect(strip().find('[data-test="secret-strip"]').exists()).toBe(false)
    soloArrived({ id: '神社4', title: '神社' }, '2027-01-04', at(4, 10))
    expect(soloGame.value).toBeNull()
  })
})
