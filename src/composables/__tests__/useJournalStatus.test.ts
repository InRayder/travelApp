// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'

const db = vi.hoisted(() => ({ books: new Set<string>() }))
vi.mock('../../services/journal', async orig => ({ ...(await orig<object>()), hasJournal: async (id: string) => db.books.has(id) }))

import { useJournalStatus } from '../useJournalStatus'
import { journalId } from '../../services/journal'
import { useAuthStore } from '../../stores/auth'
import { useTripListStore } from '../../stores/tripList'
import { useTripStore } from '../../stores/trip'

const user = (uid: string) => ({ uid, name: uid, photoURL: '', provider: 'google.com' })
const settle = async () => { await nextTick(); await new Promise(r => setTimeout(r)) }

beforeEach(() => { localStorage.clear(); db.books.clear(); setActivePinia(createPinia()) })

it('同一個瀏覽器換帳號登入，看不到別人在同一趟的手札', async () => {
    const auth = useAuthStore(), list = useTripListStore(), store = useTripStore()
    store.id = 't1'
    list.trips = [{ ...list.trips[0], id: 't1', cloud: true }]
    auth.user = user('a')
    db.books.add(journalId('t1', 'a'))
    const scope = effectScope(), status = scope.run(() => useJournalStatus())!
    await settle()
    expect(status.has.value).toBe(true)
    auth.user = user('b')
    await settle()
    expect(status.has.value).toBe(false)
    auth.user = null
    await settle()
    expect(status.has.value).toBe(false)
    scope.stop()
})
