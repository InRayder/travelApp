import { onePhone, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'

/** 結局演哪一個：臥底看有沒有被抓到；人人有任務看自己有沒有做到，共用一支手機就看過半 */
export function won(d: SecretDay): boolean {
  if (!d.end) return false
  if (d.mode === 'spy') return !!d.end.hit[d.end.who[0]]
  if (!onePhone.value && d.players.includes(secret.uid)) return !!d.end.done[secret.uid]
  return d.players.filter(u => d.end!.done[u]).length * 2 >= d.players.length
}
/** 結局的主角穿哪一套 */
export const hero = (d: SecretDay) => Math.max(0, d.players.indexOf(d.mode === 'spy' ? d.end?.who[0] || '' : secret.uid))
