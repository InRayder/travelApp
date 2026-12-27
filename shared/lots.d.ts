import type { Day, Event, Guide } from '../src/stores/types'

export type LotKind = 'meal' | 'cafe' | 'spot'
export const LOT_KINDS: LotKind[]
export interface Lot {
    from: 'guide' | 'backup'
    /** 攻略或備案的 id */
    id: string
    /** 攻略的標題；備案是空的 */
    key: string
    title: string
    place: string
    kind: LotKind
    lat?: number
    lng?: number
}
export function iconCategory(icon: string | undefined): Event['category']
export function lotPool(from: { guides: { key: string; guide: Guide }[]; backups: Event[]; days: Pick<Day, 'events'>[] }): Lot[]
export function drawLot(lots: Lot[], avoid?: string[], random?: () => number): Lot | null
