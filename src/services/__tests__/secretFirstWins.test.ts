import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const doc = vi.hoisted(() => ({ phase: 'reveal' as string | undefined, down: false }))
vi.mock('../firebase', () => ({ isCloudConfigured: true, firebaseConfig: {}, getFirebase: async () => ({ db: {}, app: {}, auth: {} }) }))
vi.mock('firebase/firestore', () => ({
  doc: () => ({}),
  getDoc: async () => { if (doc.down) throw new Error('offline'); return { data: () => doc.phase === undefined ? undefined : { phase: doc.phase } } },
}))
import { firstWins, secret } from '../secret'

const refused = () => Promise.reject(new Error('存不進去'))
describe('兩支手機同時按揭曉、看結局', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    secret.kind = 'cloud'; secret.tripId = 't1'
    doc.phase = 'reveal'; doc.down = false
  })
  it('旅伴的先存好了，就不算失敗', async () => {
    await expect(firstWins('2026-12-30', 'reveal', refused)).resolves.toBeUndefined()
    doc.phase = 'done'
    await expect(firstWins('2026-12-30', 'reveal', refused)).resolves.toBeUndefined()
    await expect(firstWins('_long1', 'done', refused)).resolves.toBeUndefined()
  })
  it('真的沒存進去，還是要說', async () => {
    await expect(firstWins('2026-12-30', 'done', refused)).rejects.toThrow('存不進去')
    doc.phase = 'play'
    await expect(firstWins('2026-12-30', 'reveal', refused)).rejects.toThrow('存不進去')
    doc.down = true
    await expect(firstWins('2026-12-30', 'reveal', refused)).rejects.toThrow('存不進去')
  })
})
