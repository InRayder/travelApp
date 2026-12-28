import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { saveFacts } from '../../services/collection'
import type { TripFacts } from '../../utils/collection'
import CollectionBook from '../collect/CollectionBook.vue'

const facts: TripFacts = { v: 1, title: '高雄三日', start: '2026-12-01', end: '2026-12-03', places: [], moves: [], hits: { first: '2026-12-01' }, updatedAt: '' }
const open = () => mount(CollectionBook, { global: { plugins: [createPinia()], stubs: { teleport: true, RouterLink: true } } })

describe('圖鑑的海報', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
  it('沒玩過祕密行動：沒有海報，也沒有那兩組成就；玩過才出現，點開能放大', async () => {
    saveFacts('t1', facts, false)
    const w = open()
    await w.find('[data-test="collection-ach"]').trigger('click')
    expect(w.find('[data-test="collection-film"]').exists()).toBe(false)
    expect(w.text()).not.toContain('祕密行動')

    saveFacts('t1', { ...facts, sec: { films: [{ s: 's3', d: '2026-12-01', c: '高雄', p: ['小安', '小美', '阿凱'], top: [0], ok: 1, at: [] }], tickets: [{ k: 1, d: '2026-12-02', c: '高雄', cops: ['小安'], wits: ['小美', '阿凱'], ok: true, a: [1, 1] }], days: [{ d: '2026-12-01', game: 0, star: 1, eye: 0, job: 0 }] } }, false)
    await nextTick()
    expect(w.text()).toContain('祕密行動')
    await w.find('[data-test="collection-film"]').trigger('click')
    await expect.poll(() => w.text()).toContain('1 / 6 部')
    expect(w.text()).toContain('1 / 4 個案子')
    expect(w.text()).toContain('第四個杯子')
    w.unmount()
  })
})
