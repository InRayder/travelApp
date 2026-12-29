import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { longFresh, longHere, longList, longNow, loadBook, startLong } from '../../services/longGame'
import { secret, secretArrived, setSecretOn } from '../../services/secret'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { stepsOf } from '../../utils/longGame'
import SecretView from '../../views/SecretView.vue'
import SecretStrip from '../secret/SecretStrip.vue'
import LongGame from '../secret/long/LongGame.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/secret', query: {} }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
enableAutoUnmount(afterEach)

const DATE = '2027-01-04', now = new Date(2027, 0, 4, 8, 5), stubs = { 'font-awesome-icon': true, teleport: true, LongFilm: true }
const ev = (id: string, time: string): Event => ({ id, title: id, location: '', category: 'fun', time, cost: 0 })
beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('')))
  setActivePinia(createPinia())
  const store = useTripStore()
  store.startDate = DATE
  store.days = [4, 5, 6].map(d => ({ dateStr: `1/${d} (Mon)`, events: [ev(`神社${d}`, '10:00'), ev(`老街${d}`, '15:00')] }))
  store.travelers = ['x', 'y']
  store.travelerNames = { x: '小安', y: '小美' }
  Object.assign(secret, { tripId: 't', uid: 'me', kind: 'local', ready: true, main: null, days: {}, boxes: {}, longs: {}, longVotes: {}, demoDate: '', seen: [] })
})
const T = (w: VueWrapper, t: string) => w.find(`[data-test="${t}"]`)
/** 一直按到這一步出現 */
async function until(w: VueWrapper, stop: string, seen: string[] = []) {
  for (let i = 0; i < 200; i++) {
    if (T(w, stop).exists()) return seen
    seen.push(w.find('[data-test^="long-"]:not([data-test="long-game"]):not([data-test="long-back"]):not([data-test="long-log-open"]):not([data-test="long-note-open"])').attributes('data-test')!)
    const b = ['long-open', 'long-skip', 'long-ask', 'long-open-next', 'long-reveal', 'long-next', 'long-say-0'].map(t => T(w, t)).find(x => x.exists() && x.attributes('disabled') === undefined)
    if (b) await b.trigger('click')
    else if (T(w, 'long-check').exists()) { await T(w, 'long-check-0').trigger('click'); await T(w, 'long-check-go').trigger('click') } else if (T(w, 'long-final').exists()) { for (let q = 0; q < 6; q++) { const o = w.find(`[data-test^="long-final-${q}-"]`); if (o.exists()) await o.trigger('click') } await T(w, 'long-send').trigger('click') } else throw new Error(`卡在 ${seen[seen.length - 1]}`)
    await flushPromises()
  }
  throw new Error('沒有結束')
}

describe('長篇劇本殺：一支手機兩個人', () => {
  it('從書架挑一本、排角色、玩到拿獎勵；每個人的本子都要先交手機', async () => {
    await setSecretOn(true, 'one')
    vi.useFakeTimers({ now, toFake: ['Date'] })
    try {
      const w = mount(SecretView, { global: { stubs } })
      await flushPromises()
      expect(T(w, 'long-new').exists()).toBe(true)
      await T(w, 'long-new').trigger('click')
      await vi.waitFor(() => expect(T(w, 'long-book-photo').exists()).toBe(true))
      await T(w, 'long-book-photo').trigger('click')
      await vi.waitFor(() => expect(T(w, 'long-go').exists()).toBe(true))
      // 三天的行程只能選三天；每個人都有角色
      expect(T(w, 'long-days-3').attributes('aria-pressed')).toBe('true')
      expect(T(w, 'long-days-4').attributes('disabled')).toBeDefined()
      expect([0, 1, 2, 3].map(i => (T(w, `long-cast-${i}`).element as HTMLSelectElement).value).filter(Boolean).sort()).toEqual(['x', 'y'])
      await T(w, 'long-go').trigger('click')
      await vi.waitFor(() => expect(T(w, 'long-game').exists()).toBe(true))
      const g = () => longNow.value!.g
      expect(g()).toMatchObject({ id: 'photo', days: 3, start: DATE, phase: 'play' })
      const seen = await until(w, 'long-over-all')
      // 兩個人各六章本子，每一章都先遮住再打開
      expect(seen.filter(x => x === 'long-book').length).toBe(24)
      expect(g().phase).toBe('done')
      expect(g().end!.g.length).toBe(4)
      expect(Object.keys(g().said).length).toBe(12)
      expect(JSON.parse(localStorage.getItem('easy_trip_secret_v1:t')!).longs._long1.phase).toBe('done')
      // 離開後可以再玩一本，舊的還翻得到
      await T(w, 'long-back').trigger('click')
      expect(T(w, 'long-new').exists()).toBe(true)
      await T(w, 'secret-tab-plot').trigger('click')
      expect(T(w, 'plot-longs').text()).toContain('玩完了')
    } finally { vi.useRealTimers() }
  }, 30_000)
})

describe('長篇劇本殺：每人一支手機', () => {
  const g = { id: 'rain' as const, cast: ['me', 'bob', '', ''], days: 3, start: DATE }
  beforeEach(async () => {
    await setSecretOn(true, 'one')
    // 用一支手機的存法開局，再當成雲端行程看，只有自己那一份
    await startLong({ ...g, cast: ['x', 'y', '', ''] })
    Object.assign(secret.longs._long1, { players: ['me', 'bob'], cast: ['me', 'bob', '', ''], names: { me: '小安', bob: '小美' } })
    secret.kind = 'cloud'
    secret.main!.phones = 'own'
    secret.main!.in = { me: 'y' }
  })
  it('只看得到自己的本子；問到旅伴的可以先往下看；今天頁會提醒', async () => {
    const b = await loadBook(secret.longs._long1)
    expect(stepsOf(b, secret.longs._long1, [0]).filter(s => s.k === 'book').every(s => s.k === 'book' && s.r === 0)).toBe(true)
    expect(longFresh(now)).toBe(true)
    expect(mount(SecretStrip, { props: { now }, global: { stubs: { ...stubs, RouterLink: { template: '<a><slot /></a>' } } } }).text()).toContain('下雨才賣的餅')
    const w = mount(LongGame, { props: { doc: '_long1', g: secret.longs._long1, now }, global: { stubs } })
    await flushPromises()
    await until(w, 'long-role')
    expect(w.text()).toContain('只有你能看')
    await until(w, 'long-rest')
    expect(w.text()).toContain('下一包今天 11:00')
    expect(longFresh(now)).toBe(false)
    // 筆記、重點只存在這支手機
    await T(w, 'long-note-open').trigger('click')
    await T(w, 'long-note-free').setValue('先問餅店')
    expect(longHere('_long1').notes[0].free).toBe('先問餅店')
    expect(JSON.stringify(secret.longs)).not.toContain('先問餅店')
  })
  it('旅伴不等我就揭曉了：漏答的都能跳過，一路看到結局', async () => {
    await loadBook(secret.longs._long1)
    const g = secret.longs._long1
    Object.assign(g, { phase: 'done', end: { g: ['-0000', '0-000', '00-00', '000-0'], ok: 1, star: [1, 1, 1, 1], chk: 0, d: DATE } })
    const w = mount(LongGame, { props: { doc: '_long1', g, now }, global: { stubs } }), seen: string[] = []
    await flushPromises()
    for (let i = 0; i < 200 && !T(w, 'long-over-all').exists(); i++) {
      seen.push(...['long-item', 'long-check', 'long-shut', 'long-end'].filter(t => T(w, t).exists()))
      const b = ['long-skip', 'long-next', 'long-open'].map(t => T(w, t)).find(x => x.exists() && x.attributes('disabled') === undefined)
      if (!b) throw new Error(`卡在 ${w.text().slice(0, 60)}`)
      await b.trigger('click')
      await flushPromises()
    }
    expect(T(w, 'long-over-all').exists()).toBe(true)
    expect([...new Set(seen)].sort()).toEqual(['long-check', 'long-end', 'long-item', 'long-shut'])
    // 揭曉後什麼都沒有寫出去
    expect([g.said, g.chk, g.voted]).toEqual([{}, {}, []])
  })
  it('按「到了」提早打開今天的下一包', async () => {
    secret.kind = 'local'
    await secretArrived('神社4', 0, now)
    expect(longList.value[0].g.open).toBeGreaterThan(1)
  })
})
