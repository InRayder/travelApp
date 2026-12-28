import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../../utils/idb', () => {
  const rows = new Map<string, unknown>()
  const store = () => ({ getAll: () => [...rows.values()], put: (r: { id: string }) => rows.set(r.id, structuredClone(r)), delete: (id: string) => rows.delete(id) })
  return {
    openIdb: () => ({ read: async (_: string, f: (s: unknown) => unknown) => structuredClone(f(store())), write: async (_: string, f: (s: () => unknown) => void) => f(store) }),
    isQuotaError: () => false, keepStorage: () => {},
  }
})
const at = vi.hoisted(() => ({ link: 'none', query: {} as Record<string, string> }))
vi.mock('../connector/useClaudeLink', async () => { const { ref } = await import('vue'); return { useClaudeLink: () => ref(at.link) } })
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/secret', query: at.query }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))

import { pagesBox } from '../../services/myPages'
import { addScript, myScripts, newScripts, removeScript } from '../../services/scriptBooks'
import { secret, setSecretOn } from '../../services/secret'
import { useTripStore } from '../../stores/trip'
import { scriptOf } from '../../utils/secretScript'
import { CRIME_BOOK, TRUTH_BOOK } from '../../utils/__tests__/fixtures/scriptBooks'
import SecretStart from '../secret/SecretStart.vue'

enableAutoUnmount(afterEach)
const DATE = '2027-01-04'
beforeEach(async () => {
  for (const x of [...myScripts.value]) await removeScript(x.id)
  localStorage.clear()
  setActivePinia(createPinia())
  Object.assign(at, { link: 'none', query: {} })
  const store = useTripStore()
  store.startDate = DATE
  store.days = [{ dateStr: '1/4 (Mon)', events: [] }]
  store.travelers = ['x', 'y', 'z']
  store.travelerNames = { x: '小安', y: '小美', z: '阿凱' }
  Object.assign(secret, { tripId: 't', uid: 'me', kind: 'local', ready: true, main: null, days: {}, boxes: {}, demoDate: '', seen: [] })
  await setSecretOn(true, 'one')
})
const open = async () => {
  const w = mount(SecretStart, { props: { date: DATE }, global: { stubs: { 'font-awesome-icon': true } } })
  await w.get('[data-test="secret-mode-script"]').trigger('click')
  return w
}
const claude = (id: string, book: unknown) => pagesBox.set({ [id]: JSON.stringify({ at: '2027-01-01T00:00:00.000Z', source: 'claude', book }) })

describe('請 Claude 寫一本新的劇本', () => {
  it('貼回來、檢查、放進清單，發下去的就是那一本；玩過就不能再選', async () => {
    const w = await open()
    await w.get('[data-test="script-ask-open"]').trigger('click')
    expect(w.get('[data-test="script-n-3"]').attributes('aria-pressed')).toBe('true')
    await w.get('[data-test="script-code"]').setValue(JSON.stringify({ ...TRUTH_BOOK, beats: [] }))
    await w.get('[data-test="script-check"]').trigger('click')
    expect(w.get('[data-test="script-problems"]').text()).toContain('旁白要剛好五句')
    expect(w.find('[data-test="script-ok"]').exists()).toBe(false)
    await w.get('[data-test="script-code"]').setValue(`\`\`\`json\n${JSON.stringify(TRUTH_BOOK)}\n\`\`\``)
    await w.get('[data-test="script-check"]').trigger('click')
    expect(w.get('[data-test="script-ok"]').text()).not.toContain('送報')
    await w.get('[data-test="script-add"]').trigger('click')
    await flushPromises()
    const mine = myScripts.value[0]
    expect(w.get(`[data-test="secret-script-${mine.id}"]`).attributes('aria-pressed')).toBe('true')
    await w.get('[data-test="secret-deal"]').trigger('click')
    await flushPromises()
    expect(scriptOf(secret.days[DATE]).t).toBe('第十三下鐘聲')
    expect(secret.days[DATE].own).toBe(mine.own)
    const next = mount(SecretStart, { props: { date: '2027-01-05' }, global: { stubs: { 'font-awesome-icon': true } } })
    await next.get('[data-test="secret-mode-script"]').trigger('click')
    expect(next.get(`[data-test="secret-script-${mine.id}"]`).attributes('disabled')).toBeDefined()
  })
  it('換了種類或人數，剛剛的檢查就不算', async () => {
    const w = await open()
    await w.get('[data-test="script-ask-open"]').trigger('click')
    await w.get('[data-test="script-code"]').setValue(JSON.stringify(TRUTH_BOOK))
    await w.get('[data-test="script-check"]').trigger('click')
    await w.get('[data-test="script-kind-crime"]').trigger('click')
    expect(w.find('[data-test="script-ok"]').exists()).toBe(false)
    await w.get('[data-test="script-check"]').trigger('click')
    expect(w.get('[data-test="script-problems"]').text()).toContain('抓兇手')
  })
  it('連好 Claude 的只要複製一句話', async () => {
    at.link = 'ready'
    const w = await open()
    await w.get('[data-test="script-ask-open"]').trigger('click')
    expect(w.get('[data-test="script-say"]').text()).toContain('3 個人玩，類型「找真相」，氣氛溫馨，難度普通')
    expect(w.find('[data-test="script-code"]').exists()).toBe(false)
    await w.get('[data-test="script-by-hand"]').trigger('click')
    expect(w.find('[data-test="script-code"]').exists()).toBe(true)
  })
  it('Claude 放進來的提醒一次；從連結打開會先選好；要按兩次才刪', async () => {
    await claude('s_abc123', TRUTH_BOOK)
    await claude('s_bad000', { kind: 'truth' })
    expect(newScripts().map(x => x.id)).toEqual(['s_abc123'])
    expect(newScripts()).toEqual([])
    at.query = { book: 's_abc123' }
    const w = mount(SecretStart, { props: { date: DATE }, global: { stubs: { 'font-awesome-icon': true } } })
    expect(w.get('[data-test="secret-script-s_abc123"]').attributes('aria-pressed')).toBe('true')
    await w.get('[data-test="secret-script-drop"]').trigger('click')
    expect(myScripts.value).toHaveLength(1)
    await w.get('[data-test="secret-script-drop"]').trigger('click')
    await flushPromises()
    expect(myScripts.value).toHaveLength(0)
  })
  it('同一本不會存兩次；抓兇手要剛好四個人', async () => {
    const id = await addScript(CRIME_BOOK)
    expect(await addScript(CRIME_BOOK)).toBe(id)
    await expect(addScript({ ...CRIME_BOOK, beats: [] })).rejects.toThrow('旁白')
    const w = await open()
    expect(w.get(`[data-test="secret-script-${id}"]`).text()).toContain('剛好四個人才能玩')
  })
})
