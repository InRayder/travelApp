/** 手機時間軸上，每種分類的底色 */
const TINT: Record<string, string> = { flight: '#D3E4F3', transport: '#D3E4F3', stay: '#E6DDF2', food: '#FADFC8', fun: '#FBE7A8', shop: '#F6D9DF' }
export const catTint = (cat?: string) => TINT[cat || ''] || '#F1EEE6'
