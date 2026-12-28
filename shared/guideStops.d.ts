import type { Day, Event } from '../src/stores/types'

export interface GuideStop { day: number; event: Event }
export function stopsByGuide(days: Day[], keys: string[]): Map<string, GuideStop[]>
