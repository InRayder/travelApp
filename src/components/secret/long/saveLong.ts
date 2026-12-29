/** 長篇的郵票、海報存成圖片。SVG 變成圖的時候讀不到外面的檔案，圖和字型都要先放進去 */
import type { LongFact } from '../../../utils/secretAward'
import { longPic, type LongPic } from './art'

const dataUrl = async (url: string) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error('圖片載不到')
  const b = await r.blob()
  return new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => no(f.error); f.readAsDataURL(b) })
}
/** 這一段範圍（U+4E00-4EFF, U+20）有沒有用到的字 */
export function inRange(range: string, codes: number[]): boolean {
  return range.split(',').some(p => {
    const m = p.trim().match(/^U\+([0-9A-F?]+)(?:-([0-9A-F]+))?$/i)
    if (!m) return false
    const from = parseInt(m[1].replace(/\?/g, '0'), 16), to = parseInt(m[2] || m[1].replace(/\?/g, 'F'), 16)
    return codes.some(c => c >= from && c <= to)
  })
}
/** 手寫字型切成很多小檔，只放用得到的那幾個 */
async function fonts(svg: string): Promise<string> {
  const codes = [...new Set(svg.replace(/<[^>]*>/g, ''))].map(c => c.codePointAt(0)!), out: Promise<string>[] = []
  for (const s of document.styleSheets) {
    let rules: CSSRuleList
    try { rules = s.cssRules } catch { continue }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule) || !/LXGW WenKai TC/.test(r.style.getPropertyValue('font-family')) || !inRange(r.style.getPropertyValue('unicode-range'), codes)) continue
      const url = r.style.getPropertyValue('src').match(/url\("?([^")]+)"?\)/)?.[1]
      if (url) out.push(dataUrl(new URL(url, s.href || location.href).href).then(d => `@font-face{font-family:"LXGW WenKai TC";font-weight:${r.style.getPropertyValue('font-weight')};src:url(${d})}`))
    }
  }
  return (await Promise.all(out)).join('')
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = () => no(new Error('圖片做不出來'))
  i.src = src
})
export const longFile = (fact: LongFact, kind: LongPic) => svgFile(longPic(fact, kind), kind === 'sheet' ? 3 : 2, `${fact.t}-${kind === 'sheet' ? '郵票' : '海報'}`)
/** 任何一張自己畫的 SVG 存成 JPEG：k 放大幾倍 */
export async function svgFile(svg: string, k: number, name: string): Promise<File> {
  const [w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/)!.slice(1).map(Number)
  const used = [...new Set([...svg.matchAll(/<image[^>]*? href="([^"]+)"/g)].map(m => m[1]))].filter(u => !u.startsWith('data:'))
  for (const [u, d] of await Promise.all(used.map(async u => [u, await dataUrl(new URL(u, location.href).href)] as const))) svg = svg.split(`href="${u}"`).join(`href="${d}"`)
  const css = await fonts(svg)
  svg = svg.replace(/^<svg ([^>]*)>/, (_, a: string) => `<svg ${/xmlns=/.test(a) ? '' : 'xmlns="http://www.w3.org/2000/svg" '}width="${w * k}" height="${h * k}" ${a}><style>${css}</style>`)
  const canvas = Object.assign(document.createElement('canvas'), { width: w * k, height: h * k }), ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = await load(url)
    ctx.drawImage(img, 0, 0, w * k, h * k)
    // iPhone 第一次畫會漏掉裡面的圖，等一下再畫一次
    await new Promise(ok => setTimeout(ok, 250))
    ctx.drawImage(img, 0, 0, w * k, h * k)
  } finally { URL.revokeObjectURL(url) }
  const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/jpeg', .92))
  if (!blob) throw new Error('沒有產生圖片')
  return new File([blob], `${name}.jpg`, { type: 'image/jpeg' })
}
