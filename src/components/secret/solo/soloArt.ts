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
    case 'shoot': return `在${at}練習了${SOLO_FRAMES[l.n]?.t || '構圖'}`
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

// ---- 構圖練習 ----
/** 輔助線。畫兩層，亮的暗的照片上都看得到 */
export function guide(id: SoloFrameId, w: number, h: number): string {
  const L = (x1: number, y1: number, x2: number, y2: number) => `M${x1 * w} ${y1 * h}L${x2 * w} ${y2 * h}`, dots = [[1, 1], [2, 1], [1, 2], [2, 2]].map(([x, y]) => `<circle cx="${x * w / 3}" cy="${y * h / 3}" r="9"/>`).join(''), third = L(1 / 3, 0, 1 / 3, 1) + L(2 / 3, 0, 2 / 3, 1) + L(0, 1 / 3, 1, 1 / 3) + L(0, 2 / 3, 1, 2 / 3), box = (a: number, b: number, c: number, d: number) => `M${a * w} ${b * h}H${c * w}V${d * h}H${a * w}z`
  const [line, more] = ({
    thirds: [third, dots], center: [L(.5, 0, .5, .36) + L(.5, .64, .5, 1) + L(0, .5, .32, .5) + L(.68, .5, 1, .5), `<circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) * .17}"/>`],
    mirror: [L(.5, 0, .5, 1) + L(.25, 0, .25, 1) + L(.75, 0, .75, 1), ''], lead: [L(0, 1, 1 / 3, 1 / 3) + L(1, 1, 1 / 3, 1 / 3) + L(1, 1, 2 / 3, 1 / 3) + L(0, 1, 2 / 3, 1 / 3), dots],
    diag: [L(0, 0, 1, 1) + L(1, 0, 0, 1), ''], frame: [box(.17, .15, .83, .85), ''], space: [box(.3, .3, .7, .7), ''], layer: [L(0, 2 / 3, 1, 2 / 3), ''],
  } satisfies Record<SoloFrameId, [string, string]>)[id]
  const word = (t: string, x: number, y: number) => tx(x * w, y * h, t, 15, '#fff', { b: 700 })
  const say = id === 'space' ? word('主角不要在這裡面', .5, .52) : id === 'layer' ? word('主角', .5, .3) + word('前景', .5, .87) : id === 'frame' ? word('外圈是門窗、樹枝', .5, .1) : ''
  return ['#000|4.5|.45', '#fff|1.8|1'].map(x => { const [c, n, o] = x.split('|'); return `<g fill="none" stroke="${c}" stroke-width="${n}" opacity="${o}"${id === 'space' || id === 'frame' ? ' stroke-dasharray="9 7"' : ''}><path d="${line}"/>${more}</g>` }).join('') + (say ? `<g style="paint-order:stroke" stroke="#0009" stroke-width="3">${say}</g>` : '')
}
/** 每一種構圖的示範，主角是阿琵 */
export function frameDemo(id: SoloFrameId): string {
  const api = (x: number, y: number, h: number) => put(doll(0), x - h * .42, y - h / 2, h * .84, h), sky = (a: string) => `<rect width="300" height="400" fill="${a}"/>`
  const INK = '#2E2C29', sea = '<rect y="267" width="300" height="133" fill="#6FA8B8"/><path d="M20 300h60M150 320h80M60 350h90M210 372h60" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>'
  const house = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M-46 0v-58h92V0z" fill="#F4E3C0"/><path d="M-62-56q30-8 62-44 32 36 62 44z" fill="#A5312A"/><path d="M-14 0v-34h28V0z" fill="#6B4A2E"/></g>`
  const art: Record<SoloFrameId, string> = {
    thirds: `${sky('#F3CFA6')}<circle cx="86" cy="96" r="34" fill="#FBEBC2"/>${sea}<path d="M140 268h160v-10q-80-14-160 10z" fill="#C9A66B"/>${api(200, 246, 96)}`,
    center: `${sky('#BFD9E4')}<rect y="290" width="300" height="110" fill="#CBB894"/><g fill="#C8432F" stroke="${INK}" stroke-width="3"><path d="M66 130h22v180H66zM212 130h22v180h-22zM52 158h196v16H52z"/><path d="M34 108q116 26 232 0v26H34z"/></g>${api(150, 214, 104)}`,
    mirror: `${sky('#CFE0D4')}${house(150, 206, 1.7)}<rect y="206" width="300" height="194" fill="#8DB8BE"/><g transform="matrix(1 0 0 -1 0 412)" opacity=".5">${house(150, 206, 1.7)}</g><path d="M30 262h90M190 300h80M70 350h110" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`,
    lead: `${sky('#F0D9B5')}<path d="M0 150h300v250H0z" fill="#9BB87E"/><path d="M-30 400L190 140h20l70 260z" fill="#D8CDB8" stroke="${INK}" stroke-width="3"/><path d="M118 400l78-240" stroke="#fff" stroke-width="6" stroke-dasharray="26 18"/>${api(200, 112, 74)}`,
    diag: `${sky('#D5CBE4')}<path d="M0 400V340h50v-50h50v-60h50v-64h50v-64h50V52h50v348z" fill="#B7A58B" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>${api(174, 130, 78)}`,
    frame: `${sky('#4A3A30')}<rect x="48" y="56" width="204" height="288" fill="#CFE0E6"/><path d="M48 260l70-76 50 46 40-34 44 48v100H48z" fill="#7FA083"/>${api(150, 256, 100)}<g fill="none" stroke="#7A5B41" stroke-width="12"><path d="M48 56h204v288H48z"/></g>`,
    space: `${sky('#A9CBD8')}<path d="M0 372q150-26 300 0v28H0z" fill="#EADBB6"/>${api(240, 346, 62)}`,
    layer: `${sky('#CDE0E4')}<path d="M0 240h300v160H0z" fill="#BFCF9C"/>${house(206, 246, 1)}${api(118, 210, 92)}${[[44, 306, 1.15], [128, 330, .9], [212, 312, 1.05], [276, 336, .85]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M0 0V120" stroke="#3E7A4C" stroke-width="7"/><path d="M0 92q-34-6-40-46 34 6 40 46zM0 78q30-4 36-40-32 4-36 40z" fill="#4C8A5B"/>${[0, 72, 144, 216, 288].map(r => `<ellipse cy="-15" rx="10" ry="14" transform="rotate(${r})" fill="#E0708A"/>`).join('')}<circle r="8" fill="#F2C94C"/></g>`).join('')}`,
  }
  return `<svg viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="示範">${art[id]}${guide(id, 300, 400)}</svg>`
}
/** 練習的照片做成一張相紙，可以存起來 */
export function framedPhoto(l: SoloLetter, url: string, city: string, d: string): string {
  const wide = !!l.r?.wide, w = wide ? 1200 : 900, h = wide ? 900 : 1200
  return `<svg viewBox="0 0 ${w + 90} ${h + 200}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="構圖練習的照片"><rect width="${w + 90}" height="${h + 200}" fill="#FFFDF6"/>${photo(url, 45, 45, w, h)}${tx(50, h + 125, l.at || city, 46, '#2E2C29', { a: 'start', f: KAI, w: w - 330 })}${tx(w + 40, h + 125, `${SOLO_FRAMES[l.n]?.t || '構圖'}　${+d.slice(5, 7)}/${+d.slice(8)}`, 34, '#A5312A', { a: 'end', f: KAI, w: 300 })}</svg>`
}

// ---- 郵票小全張 ----
const star = (x: number, y: number, r: number, c: string) => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = i * .6283 - 1.5708, q = i % 2 ? r * .45 : r; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}` }).join('')}z" fill="${c}"/>`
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
