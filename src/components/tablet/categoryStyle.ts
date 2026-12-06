/** iPad／桌面版共用的分類配色（沿用 POC 風格） */
export interface CategoryStyle { color: string; tint: string; pin: string }

const STYLES: Record<string, CategoryStyle> = {
  flight: { color: '#3F6C9E', tint: '#E6EEF7', pin: '#5B84B1' },
  transport: { color: '#3F6C9E', tint: '#E6EEF7', pin: '#5B84B1' },
  stay: { color: '#6E52B0', tint: '#EEE9F8', pin: '#7C5CBF' },
  food: { color: '#C2363B', tint: '#FBE8E8', pin: '#D64045' },
  fun: { color: '#8A6A06', tint: '#FAF0D2', pin: '#D9A514' },
  shop: { color: '#56723C', tint: '#EAF1E1', pin: '#7F9A63' }
}
const FALLBACK: CategoryStyle = { color: '#55504A', tint: '#F1EEE6', pin: '#8C877D' }

export const categoryStyle = (cat?: string): CategoryStyle => (cat && STYLES[cat]) || FALLBACK
