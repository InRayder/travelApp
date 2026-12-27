/** 東西放哪：時間和導航連結的計算。存取在 src/services/parked.ts */

export type ParkedKind = 'car' | 'bag' | 'other'
export const PARKED_KINDS: { id: ParkedKind; label: string; icon: string; hint: string }[] = [
  { id: 'car', label: '車子', icon: 'fa-solid fa-car', hint: '例如 B2 樓 C-14' },
  { id: 'bag', label: '行李', icon: 'fa-solid fa-suitcase', hint: '例如 車站東側，307 號櫃' },
  { id: 'other', label: '其他', icon: 'fa-solid fa-umbrella', hint: '例如 雨傘在入口左邊傘架' },
]
export const kindOfParked = (id: string) => PARKED_KINDS.find(k => k.id === id) || PARKED_KINDS[2]

/** 「18:00 前要拿」換成真正的時刻；那個時間今天已經過了，就是明天 */
export function dueAt(hm: string, now: Date): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm)
  if (!m) return ''
  const d = new Date(now)
  d.setHours(+m[1], +m[2], 0, 0)
  if (d <= now) d.setDate(d.getDate() + 1)
  return d.toISOString()
}

const span = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60
  return h ? m ? `${h} 小時 ${m} 分` : `${h} 小時` : `${m} 分`
}
/** 卡片上的時間；soon 是 30 分鐘內或已經過了 */
export function dueText(due: string | undefined, now: Date): { text: string; soon: boolean } | null {
  const d = due ? new Date(due) : null
  if (!d || isNaN(+d)) return null
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const left = Math.ceil((+d - +now) / 60_000)
  const day = d.toDateString() === now.toDateString() ? '' : left > 0 ? '明天 ' : `${d.getMonth() + 1}/${d.getDate()} `
  return left > 0 ? { text: `${day}${hm} 前要拿，還有 ${span(left)}`, soon: left <= 30 } : { text: `${day}${hm} 前要拿，已經過了`, soon: true }
}

/** 走回去的 Google 地圖連結 */
export const backUrl = (p: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lng.toFixed(6)}&travelmode=walking`
