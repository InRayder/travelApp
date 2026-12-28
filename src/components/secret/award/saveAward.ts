/** 海報、票根存成圖片 */
import type { FilmFact, TicketFact } from '../../../utils/secretAward'
import { scriptOf } from '../../../utils/secretScript'
import { FILM_ART, poster, ticket } from './posterArt'

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = () => no(new Error('圖片載不到'))
  i.src = src
})
export async function awardFile(a: { film?: FilmFact; ticket?: TicketFact; hide?: boolean }): Promise<File> {
  const [w, h] = a.film ? [2100, 2970] : [2320, 860], canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  Object.assign(canvas, { width: w, height: h })
  // 滿分版的底圖直接畫：有些手機會漏掉 SVG 裡面的圖
  if (a.film?.ok === 2 && !a.hide) ctx.drawImage(await load(FILM_ART[a.film.s]), 0, 0, w, h)
  const url = URL.createObjectURL(new Blob([a.film ? poster(a.film, true, a.hide) : ticket(a.ticket!, a.hide)], { type: 'image/svg+xml' }))
  try { ctx.drawImage(await load(url), 0, 0, w, h) } finally { URL.revokeObjectURL(url) }
  // 票根的齒孔是透明的
  const type = a.film ? 'image/jpeg' : 'image/png', blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, type, .92))
  if (!blob) throw new Error('沒有產生圖片')
  return new File([blob], a.film ? `${scriptOf({ sc: a.film.s }).t}${a.hide ? '-防爆雷' : ''}.jpg` : `偵探任務票根-${a.ticket!.d}${a.hide ? '-防爆雷' : ''}.png`, { type })
}
