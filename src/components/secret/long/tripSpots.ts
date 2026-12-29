import type { Event } from '../../../stores/types'

/** 從第 from 天起 days 天，每天去哪些景點。交通、住宿和吃飯不算；沒有那麼多天就是空的 */
export const tripSpots = (days: { events: Event[] }[], from: number, n: number): string[][] => Array.from({ length: n }, (_, i) =>
  [...new Set((days[from + i]?.events || []).filter(e => e.category === 'fun' || e.category === 'shop').map(e => (e.title || '').replace(/[、,，。\n]/g, ' ').trim().slice(0, 24)).filter(Boolean))].slice(0, 8))
