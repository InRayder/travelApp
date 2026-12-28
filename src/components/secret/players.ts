import type { SecretDay } from '../../utils/secret'

/** look：穿哪一套，照今天的順序排 */
export interface Player { uid: string; name: string; look: number }
export const playersOf = (d: SecretDay): Player[] => d.players.map((uid, look) => ({ uid, look, name: d.names[uid] || '旅伴' }))
