import { onePhone, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { solved } from '../../utils/secretCase'
import { pinWon } from '../../utils/secretPin'
import { teamWon } from '../../utils/secretScript'

/** 結局演哪一個：臥底看有沒有被抓到；人人有任務看自己有沒有做到，共用一支手機就看過半；接頭看過半的隊員有沒有找對人；拆彈看有沒有拆掉；案子和劇本看全隊有沒有找到真相 */
export function won(d: SecretDay): boolean {
  if (!d.end) return false
  if (d.mode === 'spy') return !!d.end.hit[d.end.who[0]]
  if (d.mode === 'case') return solved(d)
  if (d.mode === 'script') return teamWon(d)
  if (d.mode === 'pin') return pinWon(d)
  if (d.mode === 'bomb') return d.boom?.w === 'y'
  if (!onePhone.value && d.players.includes(secret.uid)) return !!d.end.done[secret.uid]
  return d.players.filter(u => d.end!.done[u]).length * 2 >= d.players.length
}
/** 結局的主角穿哪一套 */
export const hero = (d: SecretDay) => Math.max(0, d.players.indexOf(d.mode === 'spy' ? d.end?.who[0] || '' : secret.uid))
