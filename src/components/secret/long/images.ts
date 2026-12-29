/** 長篇劇本殺的手繪圖（src/assets/long/）。檔名去掉 long- 和 .webp 就是名字；看到才下載，開始玩時先下載一整本 */
import type { LongPlay } from '../../../../shared/longBook'
import { SCENE } from './art/made'

const files = import.meta.glob<string>('../../../assets/long/*.webp', { eager: true, query: '?url', import: 'default' })
const urls = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.replace(/^.*\/long-|\.webp$/g, ''), v]))
export const longImg = (name: string) => urls[name] || ''
/** 這一本用得到的圖 */
export function bookImages(b: LongPlay): string[] {
  const own = b.id === 'photo' ? /^([abw]\d_|p2)/ : b.id === 'inn' ? /^([oce]\d_|p1)/ : null
  if (own) return Object.keys(urls).filter(k => own.test(k))
  return [...new Set([...b.ch.map(c => `s_${SCENE[c.scene || '老街']}`), ...(b.key ? [`s_${b.key}`] : []), ...(b.looks || []).map(l => `d${l}`)])]
}
/** 先把整本的圖下載好，之後沒有網路也看得到。失敗就算了，看到時再抓 */
export const preload = (b: LongPlay) => Promise.all(bookImages(b).map(k => fetch(longImg(k)).catch(() => undefined))).then(() => undefined)
