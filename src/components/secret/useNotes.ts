import { effectScope, reactive, watch } from 'vue'
import { notesDay, readNotes, saveNotes, secret, type SecretNotes } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'

const open = new Map<string, SecretNotes>()
/** 這一天的筆記，改了就存。本子、案件簿、作答畫面同時開著時用的是同一份 */
export function useNotes(d: SecretDay): SecretNotes {
  const date = notesDay(d), k = `${secret.tripId}:${secret.uid}:${date}`
  if (!open.has(k)) {
    const n = reactive(readNotes(date))
    open.set(k, n)
    effectScope(true).run(() => watch(n, () => { if (secret.tripId === k.split(':')[0]) saveNotes(date, JSON.parse(JSON.stringify(n))) }, { flush: 'sync' }))
  }
  return open.get(k)!
}
