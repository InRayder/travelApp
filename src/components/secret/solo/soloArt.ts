/**
 * 「昨天的旅人」的圖：寫信的人、三幕短片、每天的明信片、郵票小全張、海報。全部回傳 SVG 字串。
 * 名字、城市、地點、自己寫的話一律跳脫（tx）；照片是手機自己轉的 data URL。
 */
import { SOLO_COLORS, SOLO_FRAMES, SOLO_PARTS, SOLO_SOUNDS, type SoloFrameId, type SoloSlot } from '../../../data/soloClues'
import { WEARS } from '../../../data/wardrobe'
import type { SoloFact } from '../../../utils/secretAward'
import { kmText, type SoloDay, type SoloDone, type SoloGame, type SoloLetter } from '../../../utils/solo'
import type { Outfit } from '../../../utils/wardrobe'
import { dollBox, dollInner, dollSvg, mysteryInner, shade, wearThumb } from '../../mascot/doll'
import { longImg } from '../long/images'
import { KAI, ems, nid, tx } from '../long/art/kit'
import type { SheetPic } from '../award/pic'
import { LET, doll, own } from '../art'
import { CITY, NIGHT, dim, put } from '../parts'

export const wearName = (id: string) => WEARS.find(w => w.id === id)?.name || ''
export const thumbOf = (s: SoloSlot, id: string) => wearThumb(s, id)
const SHADOW = '#2B2A45'
const still = (s: string) => s.replace(/ class="[^"]*"/g, '')
/** 寫信的人：猜過的東西有顏色，其他是影子。light 是放在深色背景上 */
export function him(on: Outfit, o: { fresh?: string; light?: boolean; meet?: boolean } = {}): string {
  return `<svg viewBox="${dollBox(on).join(' ')}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${o.meet ? still(dollInner(on)) : mysteryInner(on, o.light ? '#6E6A92' : SHADOW, o.fresh)}</svg>`
}
export const me = () => doll(0)

// ---- 開場 ----
const letter = (x: number, y: number, s: number, c: string) => `<g class="${c}">${LET(x, y, s)}</g>`
const BENCH = '<g stroke="#2E2C29" stroke-width="3" fill="#A9713B"><path d="M150 196h150v12H150zM150 170h150v12H150z"/><path d="M162 208v32M288 208v32M162 170v38M288 170v38" stroke-width="5"/></g>'
const PRINTS = `<g fill="none" stroke="#2E2C29" stroke-opacity=".55" stroke-width="2.500">${[0, 1, 2, 3, 4].map(i => `<path d="M${70 + i * 26} ${262 - i % 2 * 7}l7-9m-7 9l9-1m-9 1l1-9"/>`).join('')}</g>`
const dark = () => shade(dollSvg({}), SHADOW)
export const SOLO_FILM: [() => string, string][] = [
  [() => `${NIGHT()}${dim(.25)}${BENCH}${letter(204, 140, .62, 'drop')}${put(doll(0), 18, 112, 120, 144, 'rise')}`, '你一個人到站。旁邊的長椅上，有一封寫著「給你」的信。'],
  [() => `${CITY()}${PRINTS}${put(dark(), 176, 118, 104, 125, 'belt2')}`, '信上說，他昨天才走過一樣的路，也是一個人。'],
  [() => `${NIGHT()}<circle class="glow" cx="165" cy="170" r="92" fill="#F7DFA0" fill-opacity=".25"/>${put(dark(), 104, 104, 122, 146, 'rise')}<text x="222" y="104" font-size="54" font-weight="900" fill="#F2C94C">？</text>`, '他沒有留名字，只在每一站留了一封信。每天晚上，猜一點他是誰。'],
]
/** 兩個人站在城市或晚上的街上 */
export const soloScene = (g: { on: Outfit } | null, night: boolean) => {
  const box = g ? dollBox(g.on) : dollBox({}), h = 170, w = h * box[2] / box[3]
  return `<svg viewBox="0 20 330 252" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${night ? NIGHT() : CITY()}${put(doll(0), 30, 104, 128, 154)}${put(g ? him(g.on, { meet: true }) : dark(), 290 - w, 258 - h, w, h)}</svg>`
}

// ---- 明信片 ----
/** 一個挑戰做到了，明信片上怎麼寫 */
export function doneLine(l: SoloLetter, city: string): string {
  const r: SoloDone = l.r || {}, at = l.at || '這裡'
  if (!l.star) return ''
  switch (l.k) {
    case 'color': return `在${at}找到了${SOLO_COLORS[l.n]?.n || '一種顏色'}`
    case 'flip': return `把${at}的風景多看了兩眼`
    case 'where': return `把${at}的樣子背了起來`
    case 'hide': return `在${at}找到了躲起來的他`
    case 'puzzle': return `把${at}拆成九塊，又拼了回來`
    case 'shoot': return `在${at}幫他補拍了一張「${SOLO_FRAMES[l.n]?.t || '底片'}」`
    case 'sketch': return `在${at}畫了三十秒`
    case 'eyes': return `閉上眼睛，聽了 ${Math.round((r.ms || 30_000) / 1000)} 秒的${city}`
    case 'point': return `指得出上一站在哪，只歪了 ${Math.round(r.off || 0)} 度`
    case 'far': return `走了 ${kmText(r.km || 0)}到${at}`
    case 'tea': return `在${at}端了一杯沒灑光的茶`
    case 'coin': return r.t ? `丟硬幣，走到了${r.t}` : '丟硬幣，走了一條沒走過的路'
    case 'say': return r.t ? `有人跟我說「${r.t}」` : '跟不認識的人說了一句話'
  }
}
/** 依寬度斷行，標點不放在行首 */
export function wrap(t: string, w: number): string[] {
  const out: string[] = []
  for (const p of t.split('\n')) {
    let line = ''
    for (const c of p.match(/[\x21-\x7e]+|[^]/gu) || []) { if (line && ems(line + c) > w && !'，。！？、」）'.includes(c)) { const open = line.endsWith('「'); out.push(open ? line.slice(0, -1) : line); line = open ? '「' : '' } line += c }
    if (line) out.push(line)
  }
  return out
}
const photo = (url: string, x: number, y: number, w: number, h: number) => { const id = nid('p'); return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/></clipPath><image href="${url}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>` }
/** 一天一張。pics 照信的順序，沒有照片的是空字串 */
export function postcard(g: Pick<SoloGame, 'city' | 'start' | 'on'>, d: SoloDay, pics: string[]): string {
  const cells = d.l.flatMap((l, i): ((x: number, y: number, w: number, h: number) => string)[] => pics[i] ? [(x, y, w, h) => photo(pics[i], x, y, w, h)] : l.r?.snd?.length ? [(x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#241B2E"/>${l.r!.snd!.map((n, k, a) => tx(x + w / 2, y + h / 2 + 12 + (k - (a.length - 1) / 2) * 52, SOLO_SOUNDS[n], 34, '#fff', { f: KAI, w: w - 24 })).join('')}`] : [])
  const boxes = [[[24, 24, 852, 430]], [[24, 24, 852, 430]], [[24, 24, 422, 430], [454, 24, 422, 430]], [[24, 24, 536, 430], [568, 24, 308, 211], [568, 243, 308, 211]]][cells.length]
  const body = cells.length ? cells.map((c, i) => c(boxes[i][0], boxes[i][1], boxes[i][2], boxes[i][3])).join('') : `<svg x="24" y="24" width="852" height="430" viewBox="0 60 330 167" preserveAspectRatio="xMidYMid slice">${NIGHT()}${put(doll(0), 70, 118, 84, 101)}${put(dark(), 176, 118, 84, 101)}</svg>`
  const lines = [...wrap(`${d.l.map(l => doneLine(l, g.city)).filter(Boolean).join('。') || '慢慢走了幾個地方'}。`, 20).slice(0, 5), ...wrap(d.say, 20).slice(0, 4)], step = lines.length > 5 ? 34 : 42, size = lines.length > 5 ? 27 : 32, H = Math.max(660, 500 + lines.length * step + 24)
  const day = Math.round((Date.parse(d.d) - Date.parse(g.start)) / 864e5) + 1, P = '#A5312A'
  return `<svg viewBox="0 0 900 ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="第 ${day} 天的明信片"><rect width="900" height="${H}" fill="#FFFDF6"/>${body}${lines.map((t, i) => tx(34, 508 + i * step, t, size, '#2E2C29', { a: 'start', f: KAI, w: 676 })).join('')}
<g transform="translate(796 562) rotate(-9)"><g fill="none" stroke="${P}" stroke-width="4"><circle r="74"/><circle r="64" stroke-width="2"/></g>${tx(0, -22, g.city, 25, P, { b: 900, w: 92 })}${tx(0, 12, `${+d.d.slice(5, 7)}/${+d.d.slice(8)}`, 26, P, { b: 900 })}${tx(0, 42, `第 ${day} 天`, 20, P)}</g></svg>`
}

// ---- 補拍他的底片 ----
const star = (x: number, y: number, r: number, c: string) => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = i * .6283 - 1.5708, q = i % 2 ? r * .45 : r; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}` }).join('')}z" fill="${c}"/>`
const GOLD = '#F8D56B'
/** 取景時疊在照片上的東西。線畫兩層，亮的暗的照片上都看得到 */
export function guide(id: SoloFrameId, w: number, h: number): string {
  const p = (x: number, y: number) => `${+(x * w).toFixed(1)} ${+(y * h).toFixed(1)}`, m = Math.min(w, h)
  const line = (d: string, dash = '7 8', o = 1) => [['#241B2E', 5, .5], ['#FFF6DC', 2.2, 1]].map(([c, n, a]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n}" stroke-opacity="${+a * o}" stroke-linecap="round" stroke-dasharray="${dash}"/>`).join('')
  const stars = [[1, 1], [2, 1], [1, 2], [2, 2]].map(([x, y]) => `<g stroke="#241B2E" stroke-width="3" stroke-linejoin="round">${star(x * w / 3, y * h / 3, 15, GOLD)}</g>`).join('')
  const word = (t: string, x: number, y: number) => `<g style="paint-order:stroke" stroke="#241B2E" stroke-opacity=".65" stroke-width="4" stroke-linejoin="round">${tx(x * w, y * h, t, 17, '#FFF6DC', { f: KAI })}</g>`
  // 外面暗一圈，中間挖洞
  const hole = (d: string, o = .42) => `<path d="M0 0H${w}V${h}H0z${d}" fill="#241B2E" fill-opacity="${o}" fill-rule="evenodd"/>`
  const round = (r: number) => `M${w / 2 - r} ${h / 2}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
  switch (id) {
    case 'thirds': return line(`M${p(0, 1 / 3)}L${p(1, 1 / 3)}M${p(0, 2 / 3)}L${p(1, 2 / 3)}`, '2 10', .75) + line(`M${p(1 / 3, 1 / 3)}L${p(2 / 3, 1 / 3)}L${p(2 / 3, 2 / 3)}L${p(1 / 3, 2 / 3)}z`) + stars
    case 'center': return hole(`M${w * .44} 0L${w / 2 - m * .27} ${h / 2}A${m * .27} ${m * .27} 0 1 0 ${w / 2 + m * .27} ${h / 2}L${w * .56} 0z`) + `<path d="M${w * .44} 0L${w / 2 - m * .27} ${h / 2}A${m * .27} ${m * .27} 0 1 0 ${w / 2 + m * .27} ${h / 2}L${w * .56} 0z" fill="${GOLD}" fill-opacity=".14"/>` + line(round(m * .27))
    case 'mirror': return `<path d="M${w / 2} 0H${w}V${h}H${w / 2}z" fill="#241B2E" fill-opacity=".13"/>` + line(`M${w / 2} 0V${h}`, '14 9') + [0, h].map(y => `<path d="M${w / 2 - 13} ${y}h26l-13 ${y ? -20 : 20}z" fill="${GOLD}" stroke="#241B2E" stroke-width="3" stroke-linejoin="round"/>`).join('') + word('摺線', .5, .13)
    case 'lead': return line(`M${p(0, 1)}Q${p(.1, .55)} ${p(.31, .37)}M${p(1, 1)}Q${p(.9, .55)} ${p(.69, .37)}`, '1 13') + stars + `<circle cx="${w / 2}" cy="${h / 2}" r="6" fill="${GOLD}" stroke="#241B2E" stroke-width="3"/>`
    case 'diag': return line(`M0 0L${w} ${h}M${w} 0L0 ${h}`) + [[.13, .13], [.87, .13]].map(([x, y]) => star(x * w, y * h, 13, GOLD)).join('')
    case 'frame': { const r = m * .36, y = h / 2, x = w / 2, d = `M${x - r} ${y + h * .3}V${y - h * .06}A${r} ${h * .28} 0 0 1 ${x + r} ${y - h * .06}V${y + h * .3}z`; return hole(d) + line(d) + word('旁邊用門窗、樹枝圍起來', .5, .94) }
    case 'space': { const k = h * .4; return line(`M${p(.3, .3)}H${w * .7}V${h * .7}H${w * .3}z`) + `<g opacity=".5">${put(shade(dollSvg({}), '#FFF6DC'), w / 2 - k * .42, h * .5 - k * .5, k * .84, k)}</g>` + word('他的位子', .5, .765) }
    case 'layer': return `<path d="M0 ${h}V${h * .72}${Array.from({ length: 9 }, (_, i) => `Q${p((i + .15) / 9, i % 2 ? .6 : .55)} ${p((i + .5) / 9, .74)}Q${p((i + .8) / 9, i % 3 ? .58 : .63)} ${p((i + 1) / 9, .73)}`).join('')}V${h}z" fill="#241B2E" fill-opacity=".4"/>` + line(`M0 ${h * 2 / 3}H${w}`, '2 10') + word('主角在這邊', .5, .3) + word('花、葉子、杯子放這裡', .5, .88)
    case 'tri': return line(`M${p(.5, .24)}L${p(.82, .74)}H${.18 * w}z`) + [[.5, .24], [.82, .74], [.18, .74]].map(([x, y], i) => `<circle cx="${x * w}" cy="${y * h}" r="17" fill="${GOLD}" stroke="#241B2E" stroke-width="3"/>${tx(x * w, y * h + 7, `${i + 1}`, 20, '#241B2E', { b: 900 })}`).join('')
    case 'spiral': { const wide = w > h, P = 1.618034, pt = (x: number, y: number) => wide ? p(y / P, x) : p(x, y / P)
      // 黃金矩形一直切掉正方形，每一塊畫四分之一圈；切四次會回到一樣的形狀、小一號
      let d = '', ox = 0, oy = 0, k = 1
      const [a, b, u] = [.618034, .381966, .236068]
      for (let i = 0; i < 3; i++) {
        const at = (x: number, y: number) => pt(ox + x * k, oy + y * k), arc = (r: number, x: number, y: number) => `A${(wide ? r * k / P * w : r * k * w).toFixed(1)} ${(wide ? r * k * h : r * k / P * h).toFixed(1)} 0 0 ${wide ? 0 : 1} ${at(x, y)}`
        if (!i) d = `M${at(1, P)}`
        d += arc(1, 0, a) + arc(a, a, 0) + arc(b, 1, b) + arc(u, 1 - u, a)
        ox += a * k; oy += b * k; k *= .145898
      }
      return line(d, '1 0') + `<g stroke="#241B2E" stroke-width="3" stroke-linejoin="round">${wide ? star(w * .276, h * .724, 15, GOLD) : star(w * .724, h * .276, 15, GOLD)}</g>` }
    case 'small': { const k = h * .2, x = w / 2 - k * .3, y = h * .62; return line(`M${x} ${y}h${k * .6}v${k}h${-k * .6}z`) + `<g opacity=".6">${put(shade(dollSvg({}), GOLD), x + 1, y + k * .16, k * .6 - 2, k * .8)}</g>` + word('主角最多這麼高', .5, .9) }
    case 'low': return line(`M0 ${h * .68}H${w}`) + `<path d="M${w / 2 - 62} ${h}q-6-40 4-74 26 6 36 24 22-6 44 0 10-18 36-24 10 34 4 74z" fill="#241B2E" stroke="#FFF6DC" stroke-width="2.2" stroke-linejoin="round"/>` + word('地面在這條線下面', .5, .74)
    case 'look': return line(`M${w * .3} 0V${h}`, '2 10') + line(`M${w * .38} ${h * .42}H${w * .84}m-15-13l15 13-15 13`, '1 0') + `<circle cx="${w * .3}" cy="${h * .42}" r="15" fill="${GOLD}" stroke="#241B2E" stroke-width="3"/>` + word('看的這邊留空', .64, .52)
    case 'odd': return line([1, 2].map(r => [0, 1, 2, 3, 4, 5].map(i => `M${w * i / 5 - 16 + (i === 0 ? 16 : i === 5 ? -16 : 0)} ${h * r / 3}`).join('')).join('') + `M0 ${h / 3}H${w}M0 ${h * 2 / 3}H${w}`, '2 10') + stars + word('不一樣的那個放在星星上', .5, .52)
  }
}
/** 他那一格底片：主角只剩一個發亮的影子 */
export function frameDemo(id: SoloFrameId): string {
  const api = (x: number, y: number, h: number) => `<ellipse cx="${x}" cy="${y}" rx="${h * .62}" ry="${h * .66}" fill="#FFF6DC" opacity=".45"/>${put(shade(dollSvg({}), '#FFFDF6'), x - h * .42, y - h / 2, h * .84, h)}`, sky = (a: string) => `<rect width="300" height="400" fill="${a}"/>`
  const INK = '#2E2C29', sea = '<rect y="267" width="300" height="133" fill="#6FA8B8"/><path d="M20 300h60M150 320h80M60 350h90M210 372h60" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>'
  const house = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M-46 0v-58h92V0z" fill="#F4E3C0"/><path d="M-62-56q30-8 62-44 32 36 62 44z" fill="#A5312A"/><path d="M-14 0v-34h28V0z" fill="#6B4A2E"/></g>`
  const cup = (x: number, y: number) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M22-26q22-2 18 16-4 14-20 12" fill="none"/><path d="M-26-36h52l-6 46q-20 8-40 0z" fill="#FFF6DC"/><ellipse cy="-36" rx="26" ry="7" fill="#8A5A3B"/></g>`
  const lamp = (x: number, y: number) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="3"><path d="M0-44v14" /><ellipse rx="25" ry="30" fill="#C8432F"/><path d="M-13-30h26v-7h-26zM-13 30h26v7h-26z" fill="#4A3A30"/><path d="M-10-26q-8 26 0 52M10-26q8 26 0 52" fill="none" stroke-opacity=".35"/></g>`
  const art: Record<SoloFrameId, string> = {
    thirds: `${sky('#F3CFA6')}<circle cx="86" cy="96" r="34" fill="#FBEBC2"/>${sea}<path d="M140 268h160v-10q-80-14-160 10z" fill="#C9A66B"/>${api(200, 246, 96)}`,
    center: `${sky('#BFD9E4')}<rect y="290" width="300" height="110" fill="#CBB894"/><g fill="#C8432F" stroke="${INK}" stroke-width="3"><path d="M66 130h22v180H66zM212 130h22v180h-22zM52 158h196v16H52z"/><path d="M34 108q116 26 232 0v26H34z"/></g>${api(150, 214, 104)}`,
    mirror: `${sky('#CFE0D4')}${house(150, 206, 1.7)}${api(150, 180, 52)}<rect y="206" width="300" height="194" fill="#8DB8BE"/><g transform="matrix(1 0 0 -1 0 412)" opacity=".5">${house(150, 206, 1.7)}</g><path d="M30 262h90M190 300h80M70 350h110" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`,
    lead: `${sky('#F0D9B5')}<path d="M0 150h300v250H0z" fill="#9BB87E"/><path d="M-30 400L190 140h20l70 260z" fill="#D8CDB8" stroke="${INK}" stroke-width="3"/><path d="M118 400l78-240" stroke="#fff" stroke-width="6" stroke-dasharray="26 18"/>${api(200, 112, 74)}`,
    diag: `${sky('#D5CBE4')}<path d="M0 400V340h50v-50h50v-60h50v-64h50v-64h50V52h50v348z" fill="#B7A58B" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>${api(174, 130, 78)}`,
    frame: `${sky('#4A3A30')}<rect x="48" y="56" width="204" height="288" fill="#CFE0E6"/><path d="M48 260l70-76 50 46 40-34 44 48v100H48z" fill="#7FA083"/>${api(150, 256, 100)}<g fill="none" stroke="#7A5B41" stroke-width="12"><path d="M48 56h204v288H48z"/></g>`,
    space: `${sky('#A9CBD8')}<path d="M0 372q150-26 300 0v28H0z" fill="#EADBB6"/>${api(240, 346, 62)}`,
    layer: `${sky('#CDE0E4')}<path d="M0 240h300v160H0z" fill="#BFCF9C"/>${house(206, 246, 1)}${api(118, 210, 92)}${[[44, 306, 1.15], [128, 330, .9], [212, 312, 1.05], [276, 336, .85]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M0 0V120" stroke="#3E7A4C" stroke-width="7"/><path d="M0 92q-34-6-40-46 34 6 40 46zM0 78q30-4 36-40-32 4-36 40z" fill="#4C8A5B"/>${[0, 72, 144, 216, 288].map(r => `<ellipse cy="-15" rx="10" ry="14" transform="rotate(${r})" fill="#E0708A"/>`).join('')}<circle r="8" fill="#F2C94C"/></g>`).join('')}`,
    tri: `${sky('#E7D2B4')}<path d="M0 250h300v150H0z" fill="#A9764C"/><path d="M0 250h300" stroke="${INK}" stroke-width="3"/><path d="M96 210h108v40H96z" fill="#C9A66B" stroke="${INK}" stroke-width="3"/>${api(150, 160, 92)}${cup(66, 322)}${cup(236, 322)}`,
    spiral: `${sky('#F1D9B4')}<path d="M0 90h300v310H0z" fill="#E9D3A2"/><path d="M300 400H0V150q20-86 130-84 96 2 118 52 10 44-30 48-30-2-26-30-54 2-60 60 4 110 168 122z" fill="#6FA8B8"/><path d="M300 318q-164-12-168-122 6-58 60-60" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>${api(217, 112, 62)}`,
    small: `${sky('#CBDDE6')}<path d="M0 350h300v50H0z" fill="#9BB87E"/><path d="M118 352q14-70 2-150h54q-10 80 8 150z" fill="#7A5B41" stroke="${INK}" stroke-width="3"/><g fill="#4C8A5B" stroke="${INK}" stroke-width="3"><circle cx="86" cy="150" r="66"/><circle cx="214" cy="150" r="66"/><circle cx="150" cy="92" r="74"/></g><circle cx="150" cy="156" r="66" fill="#4C8A5B"/>${api(232, 334, 40)}`,
    low: `${sky('#A9CFE0')}<circle cx="236" cy="74" r="28" fill="#FBEBC2"/><path d="M0 322h300v78H0z" fill="#8FB574"/>${api(150, 196, 236)}${Array.from({ length: 13 }, (_, i) => `<path d="M${i * 25 - 6} 402q4-${50 + i % 3 * 16} ${i % 2 ? 16 : 2}-${74 + i % 4 * 14} 6 40 12 ${74 + i % 4 * 14}z" fill="${i % 2 ? '#4C8A5B' : '#3E7A4C'}"/>`).join('')}`,
    look: `${sky('#F3CFA6')}${sea}<path d="M0 262h150q-10 26-50 30H0z" fill="#8A7358" stroke="${INK}" stroke-width="3"/><path d="M196 252h64l-10 16h-46zM226 250v-34l22 30z" fill="#FFF6DC" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>${api(84, 214, 98)}`,
    odd: `${sky('#3F4A68')}${[0, 1, 2].map(r => `<path d="M0 ${32 + r * 133}h300" stroke="#E3D8C0" stroke-width="3"/>`).join('')}${[0, 1, 2].flatMap(r => [50, 100, 150, 200, 250].flatMap((_, i) => r === 1 && i === 3 ? [] : [lamp(20 + i * 65, 78 + r * 133)])).join('')}${api(215, 212, 80)}`,
  }
  return `<svg viewBox="0 0 370 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="他的底片，主角沒洗出來"><rect width="370" height="420" fill="#241B2E"/>${holes(420, 0, 6)}${holes(420, 0, 348)}<svg x="35" y="10" width="300" height="400" viewBox="0 0 300 400">${art[id]}<rect width="300" height="400" fill="#C98A3D" opacity=".22"/></svg></svg>`
}
/** 底片邊上的齒孔，直的一排 */
const holes = (h: number, y: number, x: number) => Array.from({ length: Math.floor(h / 28) }, (_, i) => `<rect x="${x}" y="${y + 8 + i * 28}" width="16" height="14" rx="4" fill="#F3ECDA"/>`).join('')
/** 橫的一排 */
const rail = (w: number, y: number) => Array.from({ length: Math.floor(w / 52) }, (_, i) => `<rect x="${14 + i * 52}" y="${y}" width="28" height="22" rx="7" fill="#F3ECDA"/>`).join('')
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`
export interface SoloShot { l: SoloLetter; url: string; d: string }
/** 洗出來的一張相紙，可以存起來 */
export function framedPhoto({ l, url, d }: SoloShot, city: string): string {
  const wide = !!l.r?.wide, w = wide ? 1200 : 900, h = wide ? 900 : 1200, f = SOLO_FRAMES[l.n], W = w + 110, H = h + 290
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="補拍的照片"><rect width="${W}" height="${H}" fill="#FFFDF6"/>${photo(url, 55, 55, w, h)}${tx(60, h + 152, f?.t || '補拍', 74, '#2E2C29', { a: 'start', f: KAI, w: w - 260 })}${tx(60, h + 226, `${l.at || city}　${md(d)}`, 38, '#6A645A', { a: 'start', f: KAI, w: w - 260 })}<g transform="translate(${W - 140} ${h + 160}) rotate(-10)"><circle r="74" fill="none" stroke="#A5312A" stroke-width="5"/><circle r="63" fill="none" stroke="#A5312A" stroke-width="2"/>${tx(0, -8, '昨天的', 32, '#A5312A', { f: KAI })}${tx(0, 32, '旅人', 32, '#A5312A', { f: KAI })}</g></svg>`
}
/** 補拍的每一格接成一捲底片，一排最多三格，紅筆圈起來的是站對位置的 */
export function filmRoll(shots: SoloShot[], city: string): string {
  const fw = 330, fh = 440, rowH = 600, n = Math.min(3, shots.length), rows = Math.ceil(shots.length / 3), W = Math.max(720, n * (fw + 24) + 120), H = 210 + rows * rowH + 30
  const strip = Array.from({ length: rows }, (_, r) => {
    const y = 190 + r * rowH, row = shots.slice(r * 3, r * 3 + 3), x0 = (W - row.length * (fw + 24) + 24) / 2
    return `<g><rect y="${y}" width="${W}" height="560" fill="#241B2E"/>${rail(W, y + 12)}${rail(W, y + 526)}${row.map((s, i) => { const x = x0 + i * (fw + 24), wide = !!s.l.r?.wide, ph = wide ? fw * .75 : fh, py = y + 46 + (fh - ph) / 2; return `${photo(s.url, x, py, fw, ph)}${tx(x + 4, y + 512, `${r * 3 + i + 1}　${SOLO_FRAMES[s.l.n]?.t || ''}`, 23, '#F2B04C', { a: 'start', f: KAI, w: fw - 80 })}${tx(x + fw, y + 512, md(s.d), 21, '#F2B04C', { a: 'end', f: KAI })}${s.l.star === 2 ? `<path d="M${x + 24} ${py - 6}C${x + fw * .5} ${py - 26} ${x + fw + 16} ${py - 8} ${x + fw + 5} ${py + ph * .5}C${x + fw + 8} ${py + ph + 14} ${x + fw * .4} ${py + ph + 14} ${x + 6} ${py + ph - 6}C${x - 16} ${py + ph * .5} ${x - 6} ${py + 10} ${x + 60} ${py - 12}" fill="none" stroke="#E0503F" stroke-width="7" stroke-linecap="round" opacity=".9"/>` : ''}` }).join('')}</g>`
  }).join('')
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="補拍的一捲底片"><rect width="${W}" height="${H}" fill="#F3ECDA"/>${tx(50, 92, '他沒拍完的底片', 58, '#2E2C29', { a: 'start', f: KAI, w: W - 100 })}${tx(52, 146, `${city}　${md(shots[0].d)}${shots[shots.length - 1].d === shots[0].d ? '' : ` – ${md(shots[shots.length - 1].d)}`}　補拍了 ${shots.length} 格`, 30, '#A5312A', { a: 'start', f: KAI, w: W - 100 })}${strip}</svg>`
}

// ---- 郵票小全張 ----
const perf = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FFFDF6" stroke="#FFFDF6" stroke-width="8.500" stroke-linecap="round" stroke-dasharray="0 12"/>`
const bird = (inner: string, x: number, y: number, k: number, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k}) translate(-100 -203)">${inner}</g>`
const PAPER = ['#BFD9E4', '#F3D28A', '#EFB79C', '#CBDDB4', '#D5CBE4']
/** 整張郵票是同一幅夜景，郵票是從裡面撕下來的 */
const HILL = 'M-10 392q70-54 150-22 60-74 150-30 70-50 150-8 80-40 170 20V900H-10z'
const TOWN = [[30, 34], [72, 52], [118, 30], [452, 44], [500, 30], [545, 54]].map(([x, h]) => `<path d="M${x} 420v-${h}l16-12 16 12v${h}z" fill="#123036"/><rect x="${x + 11}" y="${428 - h}" width="10" height="13" fill="#F6CF6B"/>`).join('')
const SKY = `<rect width="600" height="880" fill="#1F4B52"/><circle cx="300" cy="286" r="250" fill="#2A5F63"/><circle cx="300" cy="286" r="186" fill="#3B7A76"/><circle cx="300" cy="286" r="124" fill="#F8E3A6"/>${[[258, 236, 17], [336, 322, 12], [352, 248, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#EBCB80"/>`).join('')}${[[60, 60], [84, 236], [96, 250], [210, 34], [402, 120], [486, 204], [548, 150], [520, 40], [336, 66], [36, 176], [566, 300], [446, 58]].map(([x, y], i) => `<path d="M${x} ${y - 6}q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6z" fill="#F8E3A6" opacity="${i % 3 ? .9 : .55}"/>`).join('')}<path d="${HILL}" fill="#1A3F46"/>${TOWN}<path d="M-10 424q300-26 620 0V900H-10z" fill="#123036"/><path d="M-10 446q310-22 620 0v34q-330-26-620 0z" fill="#D9B87A"/><path d="M560 474q120 60-60 110-420 50-430 120-10 90 470 190h150V700q-430-60-300-100 380-20 330-126z" fill="#D9B87A" opacity=".32"/>`
const PRINT = [[92, 443], [122, 451], [152, 442]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M-9 0h15M-3 0l9-6M-3 0l9 6" fill="none" stroke="#8E6A3A" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
const dot = (iso: string) => `${+iso.slice(0, 4)}.${+iso.slice(5, 7)}.${+iso.slice(8)}`
const span = (f: SoloFact) => f.from === f.d ? dot(f.d) : `${dot(f.from)} – ${f.from.slice(0, 4) === f.d.slice(0, 4) ? dot(f.d).slice(5) : dot(f.d)}`
export const outfitOf = (on: string[]): Outfit => Object.fromEntries(SOLO_PARTS.map((p, i) => [p.s, on[i]]))
/** safe：防爆雷版，見面那張只剩影子 */
export function soloSheet(f: SoloFact, safe = false): string {
  const id = nid('s'), bx = 60, by = 138, bw = 480, bh = 336, on = outfitOf(f.on), P = '#FF9C7D', base = still(dollInner({}))
  const him = safe ? `${bird(`<g stroke-width="15" stroke-linejoin="round">${shade(base, '#F8E3A6').replace(/stroke-width="7"/g, 'stroke-width="15"')}</g>`, 398, 447, .93)}${bird(shade(base, '#15323A'), 398, 447, .93)}` : bird(still(dollInner(on)), 398, 447, .93)
  const small = SOLO_PARTS.map((p, i) => {
    const x = 40 + i % 3 * 182, y = 500 + Math.floor(i / 3) * 182, ok = f.got[i] === 2, w = 156, q = 158, t = thumbOf(p.s, f.on[i]), day = f.day[i]
    return `${perf(x, y, w, q)}<g${ok ? '' : ` filter="url(#${id}m)"`}><rect x="${x + 10}" y="${y + 10}" width="${w - 20}" height="${q - 48}" fill="${PAPER[i]}"/><circle cx="${x + w / 2}" cy="${y + 66}" r="46" fill="#FFFDF6" fill-opacity=".5"/>${own(t).replace(/^<svg/, `<svg x="${x + 31}" y="${y + 19}" width="${w - 62}" height="${q - 66}"`)}</g>${day ? tx(x + 12, y + q - 13, `第 ${day} 天`, 17, '#6A645A', { a: 'start', b: 500 }) : ''}${tx(x + w - 12, y + q - 13, ok ? wearName(f.on[i]) : day ? '沒猜到' : '還沒猜過', 19, ok ? '#2E2C29' : '#6A645A', { a: 'end', b: 900, w: 76 })}`
  }).join('')
  return `<svg viewBox="0 0 600 880" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="昨天的旅人的郵票"><defs><filter id="${id}m" color-interpolation-filters="sRGB"><feColorMatrix values=".22 .42 .08 0 .26 .22 .42 .08 0 .29 .22 .42 .08 0 .30 0 0 0 1 0"/></filter><clipPath id="${id}"><rect x="${bx + 13}" y="${by + 13}" width="${bw - 26}" height="${bh - 26}"/></clipPath></defs>${SKY}<rect width="600" height="880" fill="#0E2A31" fill-opacity=".42"/>
${tx(38, 72, '昨天的旅人', 50, '#FFF3D2', { a: 'start', f: KAI })}${tx(39, 106, `寄給${f.p}`, 21, '#F6CF6B', { a: 'start', w: 270 })}${tx(562, 62, f.c, 30, '#FFF3D2', { a: 'end', w: 220, b: 900 })}${tx(562, 92, span(f), 18, '#CFE3DC', { a: 'end', b: 500, w: 250 })}
${perf(bx, by, bw, bh)}<g clip-path="url(#${id})">${SKY}${PRINT}${bird(still(dollInner({ hat: 'bamboo', neck: 'scarf' })), 232, 447, .93)}${him}</g>${star(bx + 40, by + 43, 16, '#F6CF6B')}${tx(bx + 62, by + 54, String(f.stars), 34, '#FFF3D2', { a: 'start', b: 900 })}${tx(bx + bw - 28, by + 48, '一個人的祕密行動', 18, '#FFF3D2', { a: 'end' })}${small}
<g class="pm" transform="translate(482 762) rotate(-11)"><g fill="none" stroke="${P}" stroke-width="4"><circle r="70"/><circle r="60" stroke-width="2"/><path d="M-67-19H67M-67 21H67" stroke-width="2.500"/>${[-56, -40, -24, -8].map(y => `<path d="M-170 ${y}q12-9 25 0t25 0 25 0 25 0"/>`).join('')}</g>${tx(0, -29, f.c, 24, P, { w: 84, b: 900 })}${tx(0, 8, dot(f.d), 19, P, { b: 900 })}${tx(0, 43, '走完了', 19, P, { b: 900 })}</g></svg>`
}
/** 每一晚都猜對才有。橋上是今天的你，水裡照出來的是昨天的他 */
export const soloPoster = (f: SoloFact) => `<svg viewBox="0 0 1050 1485" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="昨天的旅人的手繪海報"><image href="${longImg('solo')}" width="1050" height="1485"/>${tx(525, 92, `${f.c}的早上，昨天的晚上`, 36, '#FFF6DA', { w: 860, sp: 7 })}${tx(525, 1352, `主演　${f.p}`, 40, '#FFF6DA', { w: 800, b: 900 })}${tx(525, 1406, `${f.c}　${span(f)}`, 29, '#B9CBE6', { w: 860, b: 500 })}</svg>`
export type SoloPic = 'sheet' | 'poster'
export const soloPic = (f: SoloFact, kind: SoloPic, safe = false) => kind === 'sheet' ? soloSheet(f, safe) : soloPoster(f)
/** 放大看的那一張（AwardSheet） */
export const soloAward = (f: SoloFact, kind: SoloPic): SheetPic => ({ svg: hide => soloPic(f, kind, hide), title: `昨天的旅人的${kind === 'sheet' ? '郵票' : '海報'}`, file: `昨天的旅人-${kind === 'sheet' ? '郵票' : '海報'}`, safe: kind === 'sheet' })
