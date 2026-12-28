/**
 * 祕密行動玩完拿到的圖：六張 A4 電影海報（一般版、滿分版）和四張偵探任務的票根。用到才載入。
 * 一般版是剪紙畫，只畫一開始就知道的事；滿分版是手繪油畫（src/assets/secret/），畫的是真相那一幕。
 * 畫稿和產生程式在 Project files 的 secret-game-poc/posters/。名字、城市、地點是使用者打的，一律跳脫。
 */
import s2 from '../../../assets/secret/film-s2.webp'
import s3 from '../../../assets/secret/film-s3.webp'
import s4 from '../../../assets/secret/film-s4.webp'
import s5 from '../../../assets/secret/film-s5.webp'
import s6 from '../../../assets/secret/film-s6.webp'
import s7 from '../../../assets/secret/film-s7.webp'
import { CASES } from '../../../data/secretCases'
import type { ScriptId } from '../../../data/secretScripts'
import { escapeHtml } from '../../../utils/escapeHtml'
import type { FilmFact, TicketFact } from '../../../utils/secretAward'
import { scriptOf } from '../../../utils/secretScript'
import { roleArt } from '../scriptArt'
import { GLYPHS } from './glyphs'

export const FILM_ART: Record<ScriptId, string> = { s2, s3, s4, s5, s6, s7 }
const PW = 1050, PH = 1485, INK = '#2E2C29'
interface Film { city: string; people: string[]; top: number[]; ok: number; stops: string[]; date: string }
const ems = (s: string) => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? .56 : 1), 0)
const SANS = "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif"
/** a 對齊、b 粗細、f 片名用的字、w 最大寬度（放不下就縮小）、sp 字距、st 描邊 */
interface TextMore { a?: 'start' | 'end'; b?: number; f?: 'tall' | 'serif' | 'kai' | 'dela'; w?: number; sp?: number; st?: string; sw?: number }
/** 一行字。片名的字存成路徑，不用等字型下載，存成圖片也一樣 */
function T(x: number, y: number, t: string, size: number, fill: string, o: TextMore = {}): string {
  const sp = o.sp || 0, n = [...t].length, s = o.w ? Math.min(size, (o.w - sp * (n - 1)) / Math.max(1, ems(t))) : size
  const line = o.st ? ` stroke="${o.st}" stroke-width="${o.sw || 6}" paint-order="stroke" stroke-linejoin="round"` : '', g = o.f && [...t].map(c => GLYPHS[o.f!][c])
  if (g && g.every(Boolean)) {
    const k = s / 1000
    let at = o.a === 'start' ? x : x - (g.reduce((w, c) => w + c[0] * k, 0) + sp * (n - 1)) / 2
    const put = (more: string) => { let px = at; return g.map(([w, d]) => { const p = `<path transform="translate(${px.toFixed(1)} ${y}) scale(${k.toFixed(4)})" d="${d}"${more}/>`; px += w * k + sp; return p }).join('') }
    // 描邊先畫完，才不會蓋到旁邊的字
    return `<g fill="${fill}">${o.st ? put(` stroke="${o.st}" stroke-width="${Math.round((o.sw || 6) / k)}" stroke-linejoin="round"`) : ''}${put('')}</g>`
  }
  return `<text x="${x + (o.a === 'start' ? 0 : sp / 2)}" y="${y}" font-size="${s.toFixed(1)}" fill="${fill}" text-anchor="${o.a || 'middle'}" font-family="${SANS}" font-weight="${o.b || 700}"${sp ? ` letter-spacing="${sp}"` : ''}${line}>${escapeHtml(t)}</text>`
}
let uid = 0
/** 演第 i 個角色的阿琵：x 是身體中間，y 是腳底，s 是倍率 */
const D = (id: ScriptId, i: number, x: number, y: number, s: number, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s}) translate(-100 -203)">${roleArt(id, i).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`
const rep = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')

/** 海報下面的演職員表：每個人都是主演，名字一樣大。星星最多的人排前面，標「領銜主演」；同分就一起領銜 */
function bill(id: ScriptId, d: Film, x: number, y: number, w: number, ink: string, acc: string): string {
  const who = scriptOf({ sc: id }).roles.map((r, i) => ({ r: r.n, p: d.people[i], lead: d.top.includes(i) })), real = who.filter(p => p.p), guest = who.filter(p => !p.p).map(p => p.r)
  const lead = real.filter(p => p.lead), all = lead.length ? [...lead, ...real.filter(p => !p.lead)] : real, k = lead.length || real.length
  const n = all.length, col = Math.min(w / n, 300), gap = guest.length ? 0 : 1, at = (i: number) => x + (i - (n - 1) / 2) * col
  const size = Math.min(gap ? 60 : 54, ...all.map(p => (col - 22) / ems(p.p))), rs = Math.min(25, ...all.map(p => (col - 14) / ems(p.r)))
  // 一組的標題：兩邊拉線，看得出來蓋住哪幾個人
  const head = (a: number, b: number, t: string, c: string) => { const cx = (at(a) + at(b)) / 2, half = (b - a + 1) * col / 2 - 12, tw = ems(t) * 13 + 14
    return T(cx, y + 26, t, 26, c, { b: 900, sp: 2 }) + (half - tw > 8 ? `<path d="M${cx - half} ${y + 17}H${cx - tw}M${cx + tw} ${y + 17}H${cx + half}" stroke="${c}" stroke-width="3"/>` : '') }
  let yy = y + 128 + gap * 6, h = head(0, k - 1, '領銜主演', acc) + (k < n ? head(k, n - 1, '主演', ink) : '')
  all.forEach((p, i) => { h += T(at(i), yy - size * .92 - 12, p.r, rs, ink, { b: 500 }) + T(at(i), yy, p.p, size, i < k ? acc : ink, { b: 900 }) })
  if (guest.length) h += T(x, yy += 38, `特別客串　阿琵 飾 ${guest.join('、')}`, 23, ink, { w, b: 500 })
  if (d.stops.length) h += T(x, yy + 40 + gap * 6, `拍攝地點　${d.stops.join('、')}`, 23, ink, { w })
  return h + T(x, yy + (d.stops.length ? 74 : 44) + gap * 8, `${d.date}　${d.city}　Easy Trip 出品`, 23, ink, { w, b: 500 })
}
/** 結局的章：滿分、解開了、沒解開 */
const seal = (x: number, y: number, ok: number, c: string, bg: string) => `<g transform="translate(${x} ${y}) rotate(-12)"><circle r="78" fill="${bg}"/><circle r="70" fill="none" stroke="${c}" stroke-width="6"/><circle r="60" fill="none" stroke="${c}" stroke-width="2"/>${T(0, -6, ok === 2 ? '滿分' : ok ? '真相' : '懸案', 44, c, { b: 900 })}${T(0, 40, ok === 2 ? '通關' : ok ? '大白' : '未解', 44, c, { b: 900 })}</g>`

const DRAW: Record<ScriptId, (d: Film) => string> = {
  s2(d) {
    const fold = (x: number, k: number) => `<g transform="translate(${x} 0) scale(${k} 1)"><path d="M0 0H190Q120 420 176 760T150 1130H0z" fill="#9E2A38"/><path d="M52 0Q40 500 60 1130H28Q14 560 22 0zM134 0Q84 460 122 760T104 1130H84Q104 760 66 420T108 0z" fill="#7C1C2B"/></g>`
    return `<rect width="1050" height="1485" fill="#3B0F1D"/><circle cx="525" cy="640" r="392" fill="#F4DB97"/><circle cx="525" cy="640" r="392" fill="none" stroke="#E2B95A" stroke-width="14"/>
      ${rep(5, i => { const a = (i * 72 - 90) / 57.2958; return `<circle cx="${525 + 232 * Math.cos(a)}" cy="${640 + 232 * Math.sin(a)}" r="84" fill="#E5BF66"/><path d="M${525 + 232 * Math.cos(a) - 84} ${640 + 232 * Math.sin(a)}a84 84 0 0 1 168 0a84 74 0 0 0-168 0z" fill="#C99A3E"/>` })}<circle cx="525" cy="640" r="40" fill="#C99A3E"/>
      ${fold(0, 1)}${fold(1050, -1)}<path d="M0 1036h1050v449H0z" fill="#26080F"/><path d="M0 1036h1050v16H0z" fill="#C99A3E"/>
      <ellipse cx="300" cy="1036" rx="150" ry="16" fill="#160408"/><ellipse cx="750" cy="1036" rx="150" ry="16" fill="#160408"/>${D('s2', 0, 300, 1036, 1.8)}${D('s2', 1, 750, 1036, 1.8, true)}
      <g transform="translate(485 900) scale(1.95)"><path d="M14 0h14v14q12 10 12 22v32q0 4-4 4H6q-4 0-4-4V36q0-12 12-22z" fill="#8CCBC0" stroke="${INK}" stroke-width="2.5"/><path d="M17 1L4-34M26 1l14-36" stroke="#D8472F" stroke-width="4" stroke-linecap="round"/><rect x="2" y="38" width="38" height="18" fill="#FFF6DC"/></g>
      <rect x="150" y="78" width="750" height="172" rx="14" fill="#FFF3D2" stroke="#C99A3E" stroke-width="16"/><g fill="#F7C948" stroke="#8A5A14" stroke-width="2">${rep(24, i => `<circle cx="${165 + i * 31.3}" cy="78" r="7"/><circle cx="${165 + i * 31.3}" cy="250" r="7"/>`)}</g>
      ${T(525, 158, `${d.city}月光戲院`, 64, '#9E2A38', { w: 660, sp: 8, b: 900 })}${T(525, 216, '今晚演完，明天就拆了', 36, '#3B0F1D', { sp: 5 })}
      ${T(525, 1184, '最後一場電影', 144, '#F4DB97', { f: 'tall', sp: 6, b: 400 })}
      <path d="M70 1214h910v98a28 28 0 0 0 0 56v98H70v-98a28 28 0 0 0 0-56z" fill="#F4DB97"/><path d="M838 1236v208" stroke="#9E2A38" stroke-width="4" stroke-dasharray="4 13" stroke-linecap="round"/>${bill('s2', d, 454, 1230, 700, '#3B0F1D', '#9E2A38')}
      ${T(896, 1318, 'F 排', 34, '#9E2A38', { b: 900 })}${T(896, 1370, '7・8', 36, '#9E2A38', { b: 900 })}${T(896, 1412, '雙人座', 23, '#3B0F1D')}${seal(118, 890, d.ok, '#F4DB97', '#3B0F1D')}`
  },
  s3(d) {
    const cup = (x: number, y: number, c?: string, dk?: string) => `<g transform="translate(${x} ${y})"><path d="M0-34v22" stroke="#4A2C1C" stroke-width="7"/><path d="M-9-14q0 14 9 14" fill="none" stroke="#4A2C1C" stroke-width="7" stroke-linecap="round"/>${c ? `<path d="M0 4q-27 2-27 26t27 24" fill="none" stroke="${c}" stroke-width="13"/><path d="M0-8h72v64q0 14-14 14H14Q0 70 0 56z" fill="${c}"/><path d="M52-8h20v64q0 14-14 14h-8q4-40 2-78z" fill="${dk}"/>` : ''}</g>`
    return `<rect width="1050" height="1485" fill="#DCE8E2"/><path d="M0 0h1050v430q-200-70-420 0T0 400z" fill="#C6DAD4"/>
      <path d="M430 500q-130-110-30-250T380-10h110q50 170-40 270t70 240zM650 500q90-110 10-240t60-270h84q-90 190-20 290t-40 220z" fill="#F3F8F4"/>
      <path d="M842 640q160-10 160 140T826 936" fill="none" stroke="#123A44" stroke-width="62"/>
      <clipPath id="cp3"><path d="M208 500h640v480q0 110-110 110H318q-110 0-110-110z"/></clipPath><g clip-path="url(#cp3)"><rect x="200" y="490" width="660" height="620" fill="#1B5360"/><circle cx="690" cy="630" r="54" fill="#F2DFA2"/>
      <path d="M180 960L360 640l90 120 120-190 180 260 60-70 90 200v200H180z" fill="#2F7280"/><path d="M570 570l-66 104 40-14 28 28 30-30 48 24zM360 640l-48 86 34-10 22 22 38-32z" fill="#E9F2EE"/><path d="M180 860q170-70 340-10t360-20v300H180z" fill="#8DB4B0"/>
      <g transform="translate(560 700)"><path d="M0 170V70h210v100z" fill="#7A4A2A"/><path d="M0 92h210M0 116h210M0 140h210" stroke="#5C341B" stroke-width="4"/><path d="M-26 78L105 0l131 78z" fill="#4A2C1C"/><rect x="26" y="92" width="58" height="46" fill="#F7CE62" stroke="#4A2C1C" stroke-width="6"/><path d="M55 92v46" stroke="#4A2C1C" stroke-width="5"/><rect x="128" y="88" width="50" height="82" fill="#4A2C1C"/><path d="M122 126h62" stroke="#C79A5E" stroke-width="12"/></g>
      <path d="M180 900q180-60 360 0t360-16v240H180z" fill="#C4D8D2"/>${D('s3', 0, 338, 1052, .98)}${D('s3', 1, 520, 1052, .98)}${D('s3', 2, 734, 1052, .98, true)}<path d="M180 1040q90-26 180 0t180 0 180 0 180 0v80H180z" fill="#F3F8F4"/></g>
      <path d="M208 500h640v480q0 110-110 110H318q-110 0-110-110z" fill="none" stroke="#123A44" stroke-width="26" stroke-linejoin="round"/>
      <path d="M0 1090h1050v38H0z" fill="#7A4A2A"/><path d="M0 1118h1050v12H0z" fill="#4A2C1C"/>${[['#D0432F', '#A93121'], ['#E3A52A', '#B97F14'], ['#3E79A8', '#2C5B83'], []].map((c, i) => cup(168 + i * 226, 1150, c[0], c[1])).join('')}
      ${T(525, 118, `三個人過夜，四個杯子用過`, 42, '#123A44', { sp: 8 })}${T(525, 330, '第四個杯子', 184, '#123A44', { f: 'serif', b: 900, sp: 4, st: '#DCE8E2', sw: 16 })}${T(525, 410, `在${d.city}聽到的山屋怪談`, 36, '#A93121', { w: 800, sp: 3 })}
      ${T(858, 1176, '還有一個呢？', 26, '#A93121', { a: 'start', w: 150 })}${bill('s3', d, 458, 1238, 740, '#123A44', '#A93121')}${seal(935, 1335, d.ok, '#A93121', '#DCE8E2')}`
  },
  s4(d) {
    return `<rect width="1050" height="1485" fill="#152B52"/><g fill="#F6E7B4">${rep(60, i => { const x = (i * 197 + 40) % 1050, y = (i * 131 + 30) % 860; return y < 230 || (y < 390 && x < 720) ? '' : `<circle cx="${x}" cy="${y}" r="${1.6 + i % 3 * 1.3}"/>` })}</g>
      <path d="M760 500L0 380v340L760 560z" fill="#0D1C39"/><path d="M752 500L0 382M752 562L0 718" stroke="#F0C44C" stroke-width="5" stroke-dasharray="4 18" stroke-linecap="round"/><path d="M812 500l238-40v150l-238-48z" fill="#0D1C39"/><path d="M818 500l232-40M818 562l232 48" stroke="#F0C44C" stroke-width="5" stroke-dasharray="4 18" stroke-linecap="round"/>
      ${T(250, 574, '21:10', 92, '#F0C44C', { b: 900 })}<path d="M400 543h54m-20-16l20 16-20 16" fill="none" stroke="#F0C44C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>${T(585, 566, '21:17', 72, '#F0C44C', { b: 900 })}
      <path d="M0 960q260-60 525-20t525-30v575H0z" fill="#1D4A74"/><path d="M0 1010q200-30 430 0t620-20" fill="none" stroke="#3E7BA6" stroke-width="7"/>
      <path d="M520 1040q60-110 160-116t200 4q100 20 170 116z" fill="#0F2038"/>
      <clipPath id="cp4"><path d="M722 600h126l46 350H676z"/></clipPath><path d="M722 600h126l46 350H676z" fill="#F4EAD2"/><g clip-path="url(#cp4)"><path d="M640 670h300v74H640zM640 818h300v74H640z" fill="#C93A2C"/><path d="M806 600h100l40 350H834z" fill="#0F2038" fill-opacity=".22"/></g><rect x="762" y="768" width="38" height="48" rx="19" fill="#0F2038"/>
      <rect x="698" y="584" width="174" height="20" rx="4" fill="#0F2038"/><path d="M702 584v-32M730 584v-32M840 584v-32M868 584v-32M698 554h174" stroke="#0F2038" stroke-width="7"/><rect x="742" y="482" width="86" height="102" fill="#33435E"/><path d="M770 482v102M800 482v102" stroke="#0F2038" stroke-width="6"/><ellipse cx="785" cy="536" rx="13" ry="20" fill="#5D6C85"/><path d="M728 484q8-58 57-62 49 4 57 62z" fill="#C93A2C"/><circle cx="785" cy="416" r="11" fill="#C93A2C"/>
      <path d="M0 1130q120-34 300-36t300-4 300 4 150 30v361H0z" fill="#D8BE86"/><path d="M0 1176q200-26 480-14t570-6v329H0z" fill="#0F2038"/>${D('s4', 0, 150, 1150, 1.16)}${D('s4', 1, 398, 1144, 1.16)}${D('s4', 2, 650, 1144, 1.16, true)}${D('s4', 3, 898, 1150, 1.16, true)}
      ${T(64, 158, '燈塔暗掉的', 104, '#F4EAD2', { a: 'start', f: 'kai', sp: 4 })}${T(56, 354, '七分鐘', 212, '#F0C44C', { a: 'start', f: 'kai', sp: 2 })}
      ${T(986, 118, `${d.city}特別放映`, 44, '#F4EAD2', { a: 'end', w: 300 })}${T(986, 168, '一座只有一個燈塔的小島', 26, '#9FBAD6', { a: 'end' })}${T(986, 206, '四十年來第一次停電', 26, '#9FBAD6', { a: 'end' })}
      ${bill('s4', d, 452, 1216, 800, '#F4EAD2', '#F0C44C')}${seal(942, 1326, d.ok, '#F0C44C', '#0F2038')}`
  },
  s5(d) {
    return `<rect width="1050" height="1485" fill="#FBE0A0"/><g fill="#F8D07A">${rep(9, i => `<circle cx="${i % 2 ? 1050 : 0}" cy="${330 + i * 100}" r="${120 + i % 3 * 40}"/>`)}</g>
      <path d="M40 0v60M1010 0v60" stroke="#5A1D10" stroke-width="10"/><path d="M0 44h1050v158q-40 34-88 0-44 34-87 0-44 34-88 0-43 34-87 0-44 34-88 0-43 34-87 0-44 34-88 0-43 34-87 0-44 34-88 0-43 34-87 0-44 34-87 0-44 34-88 0z" fill="#C52F1C"/><path d="M0 44h1050v16H0z" fill="#8E1D10"/>
      ${T(525, 158, `${d.city}湯王大賽`, 96, '#FFF4D6', { w: 860, b: 900, sp: 12 })}
      ${T(525, 402, '湯王的', 150, '#5A1D10', { f: 'dela', b: 400, sp: 10 })}${T(525, 590, '最後一碗', 206, '#C52F1C', { f: 'dela', b: 400, sp: 6, st: '#FFF9EA', sw: 18 })}
      <g transform="translate(190 340) rotate(-14)"><path d="M-62 34L-74-40l38 30L0-54l36 44 38-30-12 74z" fill="#FFF4D6" stroke="#5A1D10" stroke-width="7" stroke-linejoin="round"/><path d="M-60 50H60" stroke="#5A1D10" stroke-width="12" stroke-linecap="round"/></g>
      ${T(812, 356, '五連霸的那一鍋', 32, '#5A1D10', { a: 'start', w: 205 })}${T(812, 400, '今天鹹到不能喝', 32, '#5A1D10', { a: 'start', w: 205 })}
      ${D('s5', 0, 158, 1012, 1.5)}${D('s5', 4, 892, 1012, 1.5, true)}${D('s5', 1, 330, 1018, 1.5)}${D('s5', 2, 722, 1018, 1.5, true)}${D('s5', 3, 512, 1022, 1.62)}
      <path d="M0 1130h1050v355H0z" fill="#5A1D10"/><path d="M0 1130h1050v14H0z" fill="#3D110A"/>
      <path d="M80 905q18 288 300 300h290q282-12 300-300z" fill="#FFF9EA"/><path d="M700 905h270q-18 288-300 300h-90q130-86 120-300z" fill="#E9DDC4"/><path d="M88 980q12 66 38 106h798q26-40 38-106z" fill="#2F6A8E"/><g fill="none" stroke="#FFF9EA" stroke-width="9">${rep(9, i => `<path d="M${158 + i * 88} 1055v-42h46v28h-26v-10"/>`)}</g>
      <ellipse cx="525" cy="905" rx="445" ry="66" fill="#FFF9EA"/><ellipse cx="525" cy="911" rx="408" ry="48" fill="#D9702A"/><path d="M130 901q60-40 395-40t395 40q-70-24-395-24t-395 24z" fill="#A94E17"/>
      <g fill="#F0A04B">${[[260, 921, 40], [420, 937, 26], [640, 933, 34], [790, 915, 30]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .28}"/>`).join('')}</g><g fill="#6E9B3A">${[[330, 915], [352, 925], [560, 917], [585, 925], [720, 937]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="5"/>`).join('')}</g>
      
      ${bill('s5', d, 525, 1218, 950, '#FFF4D6', '#F3B52F')}${seal(98, 1118, d.ok, '#F3B52F', '#8E1D10')}`
  },
  s6(d) {
    const car = (x: number, y: number, i: number) => `<g transform="translate(${x} ${y})"><path d="M${i ? 0 : 0} 24Q0 0 24 0h${i ? 412 : 356}${i ? 'q24 0 24 24v132H0z' : 'q80 10 80 110v46H0z'}" fill="#1F4B4A"/><path d="M0 128h460v14H0z" fill="#F1E2BD"/><path d="M16 0h${i ? 428 : 360}v10H16z" fill="#123231"/>
      <rect x="38" y="24" width="206" height="96" rx="12" fill="#F6CF6B"/><clipPath id="w${i}"><rect x="38" y="-40" width="206" height="160" rx="12"/></clipPath><clipPath id="v${i}"><rect x="38" y="24" width="206" height="96" rx="12"/></clipPath><g clip-path="url(#v${i})">${D('s6', i, 126, [172, 173, 175, 170, 162, 175][i], [.62, .6, .6, .66, .72, .6][i])}</g><rect x="38" y="24" width="206" height="96" rx="12" fill="none" stroke="#F1E2BD" stroke-width="8"/>
      <circle cx="306" cy="72" r="36" fill="#F1E2BD"/>${T(306, 91, String(i + 1), 54, '#1F4B4A', { f: 'tall', b: 400 })}${i ? '<rect x="366" y="26" width="62" height="102" rx="8" fill="#123231"/><rect x="376" y="38" width="42" height="40" rx="5" fill="#F6CF6B"/>' : '<path d="M372 28h16q34 8 42 62h-58z" fill="#F6CF6B" stroke="#F1E2BD" stroke-width="7" stroke-linejoin="round"/>'}
      ${[70, 130, 330, 390].map(c => `<circle cx="${c}" cy="162" r="19" fill="#2A2522"/><circle cx="${c}" cy="162" r="8" fill="#F1E2BD"/>`).join('')}</g>`
    const track = (y: number) => `<path d="M0 ${y}h1050" stroke="#2A2522" stroke-width="7"/><path d="M6 ${y + 12}h1050" stroke="#7A4A2A" stroke-width="14" stroke-dasharray="26 22"/>`
    return `<rect width="1050" height="1485" fill="#E2603F"/><circle cx="236" cy="500" r="104" fill="#F8E3A8"/><path d="M0 660L220 470l130 110 190-210 210 220 120-100 180 150v200H0z" fill="#B9432B"/><path d="M540 370l-84 94 48-10 36 30 42-32 46 14zM220 470l-66 58 40-4 26 20 34-26 30 6z" fill="#FFF8E6"/>
      <path d="M0 650q260-60 525-20t525-10v900H0z" fill="#FFF8E6"/>
      <g transform="translate(542 404)"><path d="M0 24Q0 0 24 0h412q24 0 24 24v132H0z" fill="#E2603F" fill-opacity=".45" stroke="#FFF8E6" stroke-width="7" stroke-dasharray="20 14"/><circle cx="70" cy="162" r="19" fill="none" stroke="#FFF8E6" stroke-width="6" stroke-dasharray="10 8"/><circle cx="390" cy="162" r="19" fill="none" stroke="#FFF8E6" stroke-width="6" stroke-dasharray="10 8"/>${T(230, 112, '7？', 100, '#FFF8E6', { b: 900 })}</g>
      ${[[604, 5, 4], [804, 3, 2], [1004, 1, 0]].map(([y, a, b]) => `${track(y + 182)}${car(48, y, a)}${car(542, y, b)}<path d="M508 ${y + 132}h34" stroke="#2A2522" stroke-width="12"/>`).join('')}
      <path d="M0 1208h1050v277H0z" fill="#1F4B4A"/>
      ${T(525, 104, `開往${d.city}的夜車`, 52, '#FFF8E6', { w: 660, sp: 10 })}${T(525, 314, '第七節車廂', 214, '#FFF8E6', { f: 'tall', sp: 0, b: 400, w: 960, st: '#B9432B', sw: 10 })}${T(48, 380, '出發七節，到站六節', 34, '#FFF8E6', { a: 'start', sp: 4 })}
      ${bill('s6', d, 525, 1222, 980, '#FFF8E6', '#F6CF6B')}${seal(952, 118, d.ok, '#FFF8E6', '#1F4B4A')}`
  },
  s7(d) {
    const burst = (x: number, y: number, r: number, c: string) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="5" stroke-linecap="round">${rep(14, i => `<path d="M${(Math.cos(i * .4488) * r * .35).toFixed(1)} ${(Math.sin(i * .4488) * r * .35).toFixed(1)}L${(Math.cos(i * .4488) * r * (i % 2 ? .8 : 1)).toFixed(1)} ${(Math.sin(i * .4488) * r * (i % 2 ? .8 : 1)).toFixed(1)}"/>`)}</g>`
    return `<rect width="1050" height="1485" fill="#17130F"/>${burst(110, 250, 84, '#C4281E')}${burst(948, 214, 104, '#C4281E')}${burst(66, 760, 60, '#C4281E')}${burst(1004, 720, 56, '#C4281E')}
      <circle cx="525" cy="600" r="420" fill="#8E6A34"/><circle cx="525" cy="600" r="420" fill="none" stroke="#C99A4E" stroke-width="10"/><circle cx="525" cy="600" r="378" fill="#F1E7D3"/>
      ${rep(60, i => { const a = i * 6 / 57.2958, q = i % 5 ? 346 : i % 15 ? 322 : 300; return `<path d="M${(525 + 362 * Math.sin(a)).toFixed(1)} ${(600 - 362 * Math.cos(a)).toFixed(1)}L${(525 + q * Math.sin(a)).toFixed(1)} ${(600 - q * Math.cos(a)).toFixed(1)}" stroke="#17130F" stroke-width="${i % 5 ? 4 : 13}"/>` })}
      <g transform="translate(525 600)"><path d="M-13 30L-10-200 0-230 10-200 13 30z" fill="#C4281E" transform="rotate(275)"/><path d="M-11 40L-8-300 0-330 8-300 11 40z" fill="#C4281E" transform="rotate(60)"/><circle r="26" fill="#17130F"/><circle r="10" fill="#C4281E"/></g>
      <path d="M690 380l40 26-14 40 52 34M730 406l62-20 34 20M716 446l-50 26M730 406l12-54" fill="none" stroke="#8E8570" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M0 1020h1050v465H0z" fill="#C4281E"/>${[[140, 0], [396, 1], [668, 2], [914, 3]].map(([x, i]) => `<path d="M${x - 40} 1016h80l${(525 - x) * .5 + 60} 170h-190z" fill="#8E150D"/>${D('s7', i, x, 1024, 1.24, i > 1)}`).join('')}
      ${T(525, 92, `${d.city}老街　長生鐘錶店`, 48, '#F1E7D3', { w: 900, sp: 5 })}${T(525, 148, '那時候，四個人都在陽台看煙火', 31, '#C99A4E', { sp: 4 })}
      ${T(525, 1188, '停在九點十分的鐘', 116, '#F1E7D3', { f: 'serif', b: 900, sp: 2, w: 970 })}${bill('s7', d, 452, 1226, 800, '#F1E7D3', '#17130F')}${seal(946, 1330, d.ok, '#F1E7D3', '#17130F')}`
  },
}
/** 滿分版：片名畫在圖裡，只疊上城市、演員和日期。[上面第一行、第二行、強調色、章的底色] */
const FULL: Record<ScriptId, [(c: string) => string, string, string, string]> = {
  s2: [c => `${c}月光戲院`, '最後一場，月亮來送信', '#F6C878', '#7C1C2B'],
  s3: [c => `${c}山上的小屋`, '起霧的晚上，有人敲了鐘', '#FFE2A8', '#0F4650'],
  s4: [c => `${c}的海邊`, '那七分鐘，是留給月亮的', '#FFE2A6', '#12376B'],
  s5: [c => `${c}湯王大賽`, '最後一碗，交給下一個人', '#FFC24A', '#8E1F12'],
  s6: [c => `開往${c}的夜車`, '少掉的那一節，燈還亮著', '#FFD98A', '#143C78'],
  s7: [c => `${c}老街　長生鐘錶店`, '有人把時間往前推了', '#FFB86A', '#6A1518'],
}
const full = (id: ScriptId, d: Film, bare: boolean) => {
  const [top, line, acc, bg] = FULL[id]
  return `${bare ? '' : `<image href="${FILM_ART[id]}" width="${PW}" height="${PH}" preserveAspectRatio="none"/>`}<linearGradient id="v1" x2="0" y2="1"><stop stop-color="#0A0610" stop-opacity=".85"/><stop offset=".55" stop-color="#0A0610" stop-opacity=".5"/><stop offset="1" stop-color="#0A0610" stop-opacity="0"/></linearGradient><path d="M0 0H1050V230H0z" fill="url(#v1)"/>${T(525, 78, top(d.city), 48, '#FFF6E0', { w: 800, sp: 10, b: 900 })}${T(525, 128, line, 31, acc, { sp: 6 })}<g transform="translate(436 1292) scale(.82)">${bill(id, d, 0, 0, 940, '#FFF6E0', acc)}</g>${seal(948, 1384, 2, acc, bg)}`
}
const dots = (iso: string) => iso.replace(/-/g, '.')
/** 一張海報。bare：滿分版不放底圖，存成圖片時分開畫 */
/** hide＝防爆雷：滿分版改用一般版的圖，蓋「滿分通關」的章 */
export function poster(f: FilmFact, bare = false, hide = false): string {
  const d: Film = { city: f.c, people: f.p, top: f.top, ok: f.ok, stops: f.at, date: dots(f.d) }, p = `p${++uid}_`
  return `<svg viewBox="0 0 ${PW} ${PH}" width="${PW}" height="${PH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${scriptOf({ sc: f.s }).t}的海報">${(f.ok === 2 && !hide ? full(f.s, d, bare) : DRAW[f.s](d)).replace(/(id="|url\(#)(?=cp|w\d|v\d)/g, `$1${p}`)}</svg>`
}

// ---- 票根 ----
const TW = 1160, TH = 430, TEAR = 846
/** 票的形狀：兩邊短的是波浪邊，撕線上下各一個小缺口。star 是破案後剪的洞 */
const ticketPath = (() => { const n = 9, h = TH / n, r = h * .3
  const side = (down: boolean) => rep(n, i => { const a = down ? i * h : TH - i * h, g = down ? 1 : -1; return `V${(a + g * (h / 2 - r)).toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 0 ${(g * 2 * r).toFixed(1)}` }) + `V${down ? TH : 0}`
  return `M0 0H${TEAR - 20}a20 20 0 0 0 40 0H${TW}${side(true)}H${TEAR + 20}a20 20 0 0 0-40 0H0${side(false)}z` })()
const starPath = (x: number, y: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => { const a = i * .6283 - 1.5708, q = i % 2 ? r * .46 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}` }).join('L')}z`

/** 小偷只看得到影子：阿琵的樣子塗成一個顏色 */
const SH = (id: ScriptId, i: number, x: number, y: number, s: number, c: string) => D(id, i, x, y, s).replace(/(fill|stroke)="(?!none|url)[^"]*"/g, `$1="${c}"`).replace(/fill="url[^"]*"/g, `fill="${c}"`).replace(/(fill|stroke|stop)-opacity="[^"]*"/g, '')
const TICKETS: { t: string; stub: string; ink: string; c: string; L: [string, string]; art: () => string }[] = [
  { t: '蛋不見了', stub: '#F2B632', ink: '#2B1D33', c: '#FFF3D6', L: ['誰拿的', '蛋在哪'],
    art: () => `<rect width="846" height="430" fill="#2C2350"/><circle cx="560" cy="150" r="250" fill="#43346F"/><circle cx="560" cy="150" r="168" fill="#5E4A8C"/><circle cx="560" cy="150" r="96" fill="#FFE9A8"/>
      ${[[352, 60], [180, 118], [300, 100], [410, 92], [760, 60], [800, 170]].map(([x, y], i) => `<path d="M${x} ${y - 9}l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#FFE9A8" fill-opacity="${i % 2 ? .6 : .95}"/>`).join('')}
      <path d="M0 300l70-34h90V206h74v60h60l40 22h120v-54h64v54h330v142H0z" fill="#33265C"/><g fill="#F2B632">${[[186, 228], [376, 310], [474, 256], [772, 312]].map(([x, y]) => `<rect x="${x}" y="${y}" width="20" height="24" rx="2"/>`).join('')}</g>
      <path d="M0 356q220-30 430-12t416-8v94H0z" fill="#120D26"/>
      <g fill="#F2B632" fill-opacity=".85">${[350, 416, 482, 700, 764, 822].map((x, i) => `<g transform="translate(${x} ${388 + i % 2 * 14}) rotate(-6)"><ellipse rx="15" ry="7"/><circle cx="19" cy="-2" r="5"/></g>`).join('')}</g>
      ${SH('s7', 1, 598, 376, 1.24, '#120D26')}
      <g transform="translate(560 268) rotate(-12)"><circle r="56" fill="#FFE9A8" fill-opacity=".28"/><path d="M0-44c22 0 34 30 34 50 0 20-14 34-34 34S-34 26-34 6c0-20 12-50 34-50z" fill="#FFF9EA" stroke="#120D26" stroke-width="5"/><g fill="#E58A5B"><circle cx="-12" cy="-6" r="6"/><circle cx="12" cy="8" r="8"/><circle cx="-6" cy="20" r="5"/></g></g>` },
  { t: '半夜的布丁', stub: '#E4694A', ink: '#FFF3D6', c: '#FFF3D6', L: ['誰吃的', '杯子在哪'],
    art: () => `<rect width="846" height="430" fill="#4A2A22"/><rect x="352" y="0" width="494" height="330" fill="#F7D994"/><path d="M846 0H352v330h494z" fill="none" stroke="#2E1713" stroke-width="14"/>
      <circle cx="520" cy="150" r="190" fill="#FFEDBB"/>${SH('s5', 1, 480, 330, 1.42, '#6A3A2A')}
      <path d="M475 0v330M599 0v330M723 0v330M352 110h494M352 220h494" stroke="#2E1713" stroke-width="7"/><path d="M0 330h846v100H0z" fill="#2E1713"/><path d="M0 330h846v10H0z" fill="#7C4A34"/>
      <g transform="translate(700 372)"><path d="M-150-250L-90-30H90L150-250z" fill="#FFF3D6" fill-opacity=".0"/><ellipse cy="22" rx="140" ry="24" fill="#F3E6CC"/><ellipse cy="18" rx="112" ry="16" fill="#D9C3A0"/>
        <path d="M-58-108H58l36 118q-94 26-188 0z" fill="#FFC94F"/><path d="M58-108l36 118q-28 8-60 11L22-108z" fill="#E9A52F"/><path d="M-58-108q58-20 116 0l12 40q-10 20-24 3-12 26-28 3-16 24-32 0-14 20-28-1-16 15-28-5z" fill="#7B3416"/><path d="M-46-104q40-12 74-6" stroke="#B4603A" stroke-width="7" stroke-linecap="round" fill="none"/>
        <circle cy="-134" r="20" fill="#D8362B"/><circle cx="-7" cy="-141" r="5" fill="#FF9A86"/><path d="M4-152q6-24 28-28" stroke="#2E1713" stroke-width="6" fill="none" stroke-linecap="round"/></g>
      <g transform="translate(548 392) rotate(-16)"><ellipse rx="26" ry="16" fill="#C9D3D6"/><path d="M24-3h86" stroke="#C9D3D6" stroke-width="10" stroke-linecap="round"/></g>` },
  { t: '怪盜的預告信', stub: '#1F3F8C', ink: '#FFF3D6', c: '#FFF3D6', L: ['怪盜是', '目標是'],
    art: () => `<rect width="846" height="430" fill="#12234F"/><circle cx="600" cy="196" r="182" fill="#F6E3A1"/><g fill="#E3C873"><circle cx="510" cy="120" r="26"/><circle cx="700" cy="110" r="16"/><circle cx="716" cy="258" r="30"/><circle cx="496" cy="250" r="14"/></g>
      <path d="M0 430L120 0h150L360 430z" fill="#F6E3A1" fill-opacity=".1"/><path d="M846 430L700 0h90l56 120z" fill="#F6E3A1" fill-opacity=".1"/>
      <path d="M0 330h354l50-34h392l50 34v100H0z" fill="#0A1433"/><path d="M404 296l196-74 196 74z" fill="#0A1433"/><g fill="#0A1433">${[430, 500, 570, 640, 710, 760].map(x => `<rect x="${x}" y="296" width="22" height="100"/>`).join('')}</g><path d="M424 312h352v80H424z" fill="#1B2F63"/><g fill="#0A1433">${[424, 490, 556, 622, 688, 754].map(x => `<rect x="${x}" y="306" width="24" height="90"/>`).join('')}</g>
      <path d="M600 92q-14 60-108 134 40-6 62 6 20-14 46-4 26-10 46 4 26-14 66-2-98-76-112-138z" fill="#8E1F2E"/><path d="M600 92q-6 70-46 140 20-14 46-4 26-10 46 4-40-72-46-140z" fill="#C4323F"/>
      ${SH('s2', 0, 600, 234, .86, '#0A1433')}<g transform="translate(592 82) rotate(-7)"><path d="M-30 0h60l-5-50q-25-8-50 0z" fill="#0A1433"/><rect x="-29" y="-16" width="58" height="12" fill="#C4323F"/><ellipse cy="2" rx="48" ry="8" fill="#0A1433"/></g><circle cx="607" cy="112" r="11" fill="#FFF9EA" stroke="#F2B632" stroke-width="4"/>
      <g transform="translate(350 210) rotate(-18)"><rect width="104" height="66" rx="6" fill="#FFF9EA"/><path d="M34 40h36l-4-22q-14-6-28 0z" fill="#0A1433"/><path d="M24 42h56" stroke="#0A1433" stroke-width="7" stroke-linecap="round"/></g><path d="M330 300q-30 24-70 26M322 266q-26 14-52 12" stroke="#FFF9EA" stroke-width="5" stroke-linecap="round" fill="none" stroke-opacity=".7"/>` },
  { t: '被調包的行李箱', stub: '#2F8F83', ink: '#FFF3D6', c: '#14343A', L: ['誰拿錯', '人在哪'],
    art: () => `<rect width="846" height="430" fill="#F7C873"/><circle cx="640" cy="214" r="120" fill="#F0874B"/><path d="M0 250h846v60H0z" fill="#E7A057"/><path d="M0 214q120-34 230-4t220-8 190 6 206-10v112H0z" fill="#F2B565"/>
      <g transform="translate(470 58) rotate(-9)"><path d="M0 44q-8-26 26-28l180-4L282-44h30l-34 54 78 2q40 4 34 22-4 18-40 20L60 66Q8 66 0 44z" fill="#FFF9EA"/><path d="M190 40l-70 84h36l106-86z" fill="#D8E2DF"/><path d="M8 50q14 14 52 14l290-14" stroke="#D8503A" stroke-width="10" fill="none"/><g fill="#14343A">${rep(9, i => `<circle cx="${70 + i * 28}" cy="${32 - i * .6}" r="5"/>`)}</g></g>
      <path d="M0 0v310M404 0v310M804 0v310" stroke="#14343A" stroke-width="12"/><path d="M0 0h846v18H0z" fill="#14343A"/><path d="M0 300h846v14H0z" fill="#14343A"/>
      <path d="M0 314h846v116H0z" fill="#2C5A5F"/><path d="M0 372h846v36H0z" fill="#14343A"/><path d="M336 390h520" stroke="#7FA9A5" stroke-width="5" stroke-dasharray="38 20"/>
      ${[[438, 0], [644, 1]].map(([x, k]) => `<g transform="translate(${x} 188)"><path d="M56 26V2h58v24" fill="none" stroke="#14343A" stroke-width="12" stroke-linejoin="round"/><rect y="24" width="170" height="160" rx="18" fill="#D8503A"/><path d="M0 134h170v32q0 18-18 18H18q-18 0-18-18z" fill="#B23B2B"/><path d="M40 24v160M130 24v160" stroke="#FFF3D6" stroke-width="11"/><rect x="66" y="80" width="38" height="24" rx="5" fill="#F2B632"/><circle cx="24" cy="188" r="9" fill="#14343A"/><circle cx="146" cy="188" r="9" fill="#14343A"/>${k ? '' : '<g transform="translate(148 40) rotate(16)"><path d="M0 0v14" stroke="#14343A" stroke-width="4"/><rect x="-20" y="14" width="40" height="54" rx="5" fill="#FFF9EA"/></g>'}</g>`).join('')}<g transform="translate(812 214) rotate(14)"><path d="M0 0v14" stroke="#14343A" stroke-width="4"/><rect x="-20" y="14" width="40" height="54" rx="5" fill="#FFF9EA"/></g>` },
]
/** hide＝防爆雷：破案的答案用膠帶貼住，圖裡也不放答案的字 */
export function ticket(f: TicketFact, hide = false): string {
  const g = TICKETS[f.k] || TICKETS[0], c = CASES[f.k] || CASES[0], id = `tk${++uid}`, light = g.c !== '#FFF3D6', n = g.t.length, cx = (TEAR + TW) / 2 - 4
  const two = n > 5 ? [g.t.slice(0, n - 3), g.t.slice(-3)] : n === 5 ? [g.t.slice(0, 3), g.t.slice(3)] : [g.t.slice(0, 1), g.t.slice(1)]
  const row = (y: number, l: string, v: string) => T(cx, y, l, 19, g.ink, { sp: 2 }) + T(cx, y + 42, v, 36, g.ink, { b: 900, w: 226 })
  const tape = (y: number, tilt: number) => `<g transform="translate(${cx} ${y}) rotate(${tilt})"><path d="M-112-20l7 6-7 7 7 7-7 7 7 7-7 6H112l-7-6 7-7-7-7 7-7-7-7 7-6z" fill="#1B1A18"/>${T(0, 10, '答案保密', 27, '#FFF3D6', { b: 900, sp: 6 })}</g>`
  const answer = (y: number, l: string, v: string, tilt: number) => hide ? T(cx, y, l, 19, g.ink, { sp: 2 }) + tape(y + 31, tilt) : row(y, l, v)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}" width="${TW}" height="${TH}" role="img" aria-label="偵探任務的票根，${g.t}，${f.ok ? '破案' : '懸案'}"><defs><clipPath id="${id}"><path clip-rule="evenodd" d="${ticketPath}${f.ok ? starPath(1076, 63, 25) : ''}"/></clipPath></defs>
  <g clip-path="url(#${id})"><svg width="${TEAR}" height="${TH}" viewBox="0 0 846 430">${g.art()}</svg><rect x="${TEAR}" width="${TW - TEAR}" height="${TH}" fill="${g.stub}"/>
  ${T(44, 62, 'EASY TRIP 偵探任務', 20, g.c, { a: 'start', b: 900, sp: 3 })}
  ${two.map((t, i) => T(42, n === 4 ? 172 + i * 104 : 164 + i * 92, t, n === 4 ? 100 : 82, g.c, { a: 'start', f: 'dela', w: 390 })).join('')}
  ${T(44, 350, `偵探　${f.cops.join('、')}`, 21, light ? '#FFF3D6' : g.c, { a: 'start', w: 270 })}${T(44, 384, `證人　${f.wits.join('、')}`, 21, light ? '#FFF3D6' : g.c, { a: 'start', w: 270 })}
  <path d="M${TEAR} 30V${TH - 30}" stroke="${g.stub === '#F2B632' ? '#2B1D33' : '#FFF3D6'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 14"/>
  <rect x="${TEAR + 26}" y="26" width="${TW - TEAR - 58}" height="${TH - 52}" rx="14" fill="none" stroke="${g.ink}" stroke-width="2.5" stroke-opacity=".55"/>
  ${T(TEAR + 50, 78, f.ok ? '破案' : '懸案', 44, g.ink, { a: 'start', f: 'dela' })}<path d="M${TEAR + 46} 104h${TW - TEAR - 98}" stroke="${g.ink}" stroke-width="2.5" stroke-opacity=".55"/>
  ${f.ok ? answer(146, g.L[0], c.sus[f.a[0]]?.[0] || '', -2) + answer(236, g.L[1], c.loc[f.a[1]]?.[0] || '', 1.5) : T(cx, 200, '真相還沒找到', 30, g.ink, { b: 900, w: 226 }) + T(cx, 246, '下次再來查一次', 21, g.ink, { w: 226 })}
  <path d="M${TEAR + 46} 312h${TW - TEAR - 98}" stroke="${g.ink}" stroke-width="2.5" stroke-opacity=".55"/>${T(cx, 348, f.c, 28, g.ink, { b: 900, w: 226 })}${T(cx, 380, dots(f.d), 20, g.ink, { w: 226 })}
  </g></svg>`
}
