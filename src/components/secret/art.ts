/** 祕密行動的插圖：阿琵的造型、信封、蠟封、炸彈、蛋。全部是寫死的字串，不放使用者打的字 */
import type { Outfit } from '../../utils/wardrobe'
import { FOOD_ARTS } from '../../data/foodIcons'
import { ICON_ARTS } from '../../data/placeIcons'
import { dollSvg } from '../mascot/doll'

let uid = 0
/** 同一頁放很多張時，裡面的 id 要不一樣 */
export const own = (s: string) => { const p = `sg${++uid}_`; return s.replace(/(id="|url\(#|href="#)/g, `$1${p}`) }

/** 第幾個玩家穿什麼：最多六個人，看衣服就認得出來 */
const LOOKS: Outfit[] = [
  { hat: 'bamboo', neck: 'scarf' }, { hat: 'knit', neck: 'scarf' }, { hat: 'bucket', body: 'stripe' },
  { hat: 'beret', neck: 'bow' }, { hat: 'cap', body: 'denim' }, { hat: 'sailor', body: 'marine' },
]
const cache = new Map<string, string>()
/** 第 i 個玩家；dark 是戴墨鏡的臥底 */
export function doll(i: number, dark = false): string {
  const k = `${i % LOOKS.length}${dark}`
  if (!cache.has(k)) cache.set(k, dollSvg({ ...LOOKS[i % LOOKS.length], ...(dark ? { face: 'shade' } : {}) }))
  return own(cache.get(k)!)
}

// ---- 信封：底、封蓋、信紙、口袋、蠟封。打開後封蓋要退到信紙後面 ----
const HEAD = '<path d="M37 27C28 20 18 18 7 20c8 3 13 6 17 10-7-1-13 0-19 4 9 0 14 2 19 5-5 1-9 4-12 9 9-3 17-4 25-4z"/><path d="M32 38a17 17 0 0 1 32-7c8 4 15 6 22 6 9 0 15 1 15 8s-7 11-16 9c-8-2-15-5-22-6a17 17 0 0 1-7 6c6 4 10 10 11 17H25c1-9 6-15 13-19a17 17 0 0 1-6-14z"/>';
const BLOB = 'M50 3c9-3 14 3 21 5 9 2 16 5 19 14 2 6 7 10 7 19 0 8-3 12-3 19 1 9-3 16-11 20-6 3-8 10-17 13-7 3-12 1-19 2-9 2-15-3-21-8-6-4-13-6-17-14-3-7-1-13-3-20-3-9-1-16 5-23 4-5 4-12 12-17C31 8 41 6 50 3z';
const CRACK = 'M56-6L48 18l9 14-13 16 11 15-9 17 7 26';
const SEAL = `<path d="${BLOB}" transform="translate(1.500 3.500)" fill="#3A1C0B" fill-opacity=".38"/><path d="${BLOB}" fill="url(#wx)"/><path d="M14 38c2-14 12-25 26-29" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3.500" stroke-linecap="round"/><path d="M88 58c-2 12-10 22-21 27" fill="none" stroke="#5E0F0A" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="50" r="35" fill="#6B130D"/><circle cx="50.800" cy="51" r="34" fill="#E8776B"/><circle cx="50" cy="50" r="33.500" fill="url(#wd)"/><g transform="translate(18.500 25) scale(.6)"><g transform="translate(2.200 2.600)" fill="#5E0F0A">${HEAD}</g><g transform="translate(-1.600 -1.800)" fill="#F29A8F">${HEAD}</g><g fill="#D24A3F">${HEAD}</g><circle cx="51" cy="35" r="3.200" fill="#6B130D"/><path d="M66 40c8 3 17 5 28 4" fill="none" stroke="#8E1F17" stroke-width="2" stroke-linecap="round"/></g>`;
const wax = () => `<svg viewBox="-6 -6 112 112" aria-hidden="true"><defs><radialGradient id="wx" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#E0584A"/><stop offset=".45" stop-color="#BE3329"/><stop offset="1" stop-color="#7E1812"/></radialGradient><linearGradient id="wd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8E1F17"/><stop offset="1" stop-color="#CB4036"/></linearGradient><clipPath id="wl"><path d="${CRACK}V120H-20V-20H56z"/></clipPath><clipPath id="wr"><path d="${CRACK}V120H130V-20H56z"/></clipPath></defs>${`<g class="whole">${SEAL}</g>`}${['l', 'r'].map(k => `<g class="half ${k}"><g clip-path="url(#w${k})">${SEAL}</g></g>`).join('')}</svg>`;
export const envBack = `<svg class="back" viewBox="0 0 280 190" aria-hidden="true"><defs><pattern id="li" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#8E2A22"/><path d="M5 11q6-8 12 0-6 8-12 0" fill="#A9443A"/></pattern></defs><rect width="280" height="190" rx="7" fill="#A97C47"/><path d="M7 7h266v120H7z" fill="url(#li)"/></svg>`
export const envFlap = `<svg class="flap" viewBox="0 0 280 118" aria-hidden="true"><path class="out" d="M5 0h270q6 0 1 5L150 113q-10 8-20 0L4 5q-5-5 1-5z" fill="#D3A768"/><path class="out" d="M4 5l126 108q10 8 20 0L276 5" fill="none" stroke="#F0CF9B" stroke-width="2"/><g class="in"><path d="M5 0h270q6 0 1 5L150 113q-10 8-20 0L4 5q-5-5 1-5z" fill="#C6985A"/><path d="M22 0h236L145 97q-5 4-10 0z" fill="url(#li)"/></g></svg>`
export const envPocket = `<svg class="pocket" viewBox="0 0 280 190" aria-hidden="true"><path d="M0 5l132 57q8 3 16 0L280 5v178q0 7-7 7H7q-7 0-7-7z" fill="#DDB478"/><path d="M0 5l132 57q8 3 16 0L280 5" fill="none" stroke="#F3D6A6" stroke-width="2"/><path d="M2 188L128 88q12-9 24 0l126 100q-2 2-5 2H7q-3 0-5-2z" fill="#7A5226" fill-opacity=".22"/><path d="M2 188L129 91q11-8 22 0l127 97q-2 2-5 2H7q-3 0-5-2z" fill="#E7C28B"/><path d="M4 186L129 91q11-8 22 0l125 95" fill="none" stroke="#F8E0B6" stroke-width="1.500"/></svg>`
export const waxSeal = () => own(wax())

/** 一封信。插圖用的小信封 */
export const LET = (x: number, y: number, s = 1, cls = '') => `<g class="${cls}"><g transform="translate(${x} ${y}) scale(${s})"><rect width="84" height="56" rx="4" fill="#E7C28B" stroke="#7A5226" stroke-width="2"/><path d="M2 2l40 30L82 2" fill="none" stroke="#7A5226" stroke-width="2"/><circle cx="42" cy="32" r="10" fill="#BE3329"/></g></g>`;

/** 選單和今天頁用的小信封 */
export const SEALED = '<svg viewBox="0 0 84 56" aria-hidden="true"><rect x="1" y="1" width="82" height="54" rx="5" fill="#E7C28B" stroke="#7A5226" stroke-width="2"/><path d="M2 3l40 30L82 3" fill="none" stroke="#7A5226" stroke-width="2"/><circle cx="42" cy="32" r="10" fill="#BE3329"/></svg>'

// ---- 小遊戲 ----
export const BOMB = `<svg class="bomb" viewBox="0 0 190 190" aria-hidden="true"><path d="M112 52c4-28 28-34 44-22" fill="none" stroke="#8C6A3F" stroke-width="7" stroke-linecap="round"/><path d="M157 12l4 11 11-3-6 10 9 7-12 1-1 12-8-9-11 5 5-11-8-8 12-1z" fill="#F2A93B"/><circle cx="92" cy="110" r="64" fill="#2E2C29"/><path d="M92 46a64 64 0 0 1 0 128 78 78 0 0 0 0-128z" fill="#1b1917"/><rect x="92" y="38" width="36" height="24" rx="5" transform="rotate(22 110 50)" fill="#4A463F"/><path d="M56 88c5-12 13-19 24-22" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="8" stroke-linecap="round"/><circle cx="74" cy="112" r="6" fill="#fff"/><circle cx="106" cy="112" r="6" fill="#fff"/><path d="M80 130c6 6 14 6 20 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
export const BOOM = '<svg class="bomb" viewBox="0 0 190 190" aria-hidden="true"><path d="M95 6l18 40 38-22-10 43 44 8-36 27 26 36-44-2-2 46-34-30-34 30-2-46-44 2 26-36L5 75l44-8-10-43 38 22z" fill="#D8472F"/><path d="M95 44l11 26 25-12-7 27 27 7-23 16 15 24-28-2-4 27-16-18-16 18-4-27-28 2 15-24-23-16 27-7-7-27 25 12z" fill="#F2C94C"/><circle cx="95" cy="98" r="17" fill="#FFF6D8"/></svg>';
/** 拆彈的三樣工具：備用電線、冷卻劑、放大鏡 */
export const KIT_ART = [
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 30a12 12 0 1 1 10 8" fill="none" stroke="#D8472F" stroke-width="5" stroke-linecap="round"/><path d="M14 28a8 8 0 1 1 7 5" fill="none" stroke="#3F7FB0" stroke-width="4" stroke-linecap="round"/><path d="M20 38q12 4 20-4" fill="none" stroke="#D8472F" stroke-width="5" stroke-linecap="round"/><path d="M38 28l7 5-5 6z" fill="#8A8172"/></svg>',
  '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="13" y="14" width="22" height="30" rx="5" fill="#BFE0EC" stroke="#2E2C29" stroke-width="2.500"/><path d="M18 14V8h12v6M30 8h8" fill="none" stroke="#2E2C29" stroke-width="3"/><path d="M24 21v16M17 25l14 8M31 25l-14 8" stroke="#3F7FB0" stroke-width="2.500" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M29 29l13 13" stroke="#8A5A22" stroke-width="7" stroke-linecap="round"/><circle cx="20" cy="20" r="13" fill="#E4F1F6" stroke="#2E2C29" stroke-width="3.500"/><path d="M12 18a8 8 0 0 1 7-6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
]
const eggArt = () => `<svg viewBox="0 0 96 96" aria-hidden="true"><defs><clipPath id="eu"><path d="M10 0h76v50l-9 7-9-8-10 8-10-8-10 8-9-8-9 8-10-7z"/></clipPath><clipPath id="ed"><path d="M10 50l10 7 9-8 9 8 10-8 10 8 10-8 9 8 9-7v46H10z"/></clipPath></defs><path d="M14 84c-6-8 6-14 34-14s40 6 34 14c-5 8-63 8-68 0z" fill="#8E6A3A"/><path d="M16 80l14 7m4-10l16 11m-2-13l20 10m-4-12l14 9" stroke="#D9B27C" stroke-width="3" stroke-linecap="round"/>${['ed', 'eu'].map(c => `<g class="${c}"><g clip-path="url(#${c})"><path d="M48 10c17 0 27 24 27 42S64 82 48 82 21 70 21 52s10-42 27-42z" fill="#F7F0E0" stroke="#2E2C29" stroke-width="2.500"/><g fill="#A9805A"><ellipse cx="36" cy="46" rx="4" ry="3"/><ellipse cx="58" cy="36" rx="3" ry="4"/><ellipse cx="62" cy="58" rx="4" ry="3"/><ellipse cx="42" cy="66" rx="3" ry="2.500"/><ellipse cx="47" cy="22" rx="2.500" ry="3"/><ellipse cx="32" cy="60" rx="2" ry="2"/><ellipse cx="54" cy="50" rx="2" ry="2"/></g></g></g>`).join('')}<path class="c1" d="M48 28l-6 9 9 6-5 8" fill="none" stroke="#2E2C29" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/><path class="c2" d="M46 51l-10-3-7 7m17-4l9 6 11-5 5 4" fill="none" stroke="#2E2C29" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const egg = () => own(eggArt())
/** 記憶行李的四格 */
export const TILES = [
  '<svg viewBox="0 0 48 48"><path d="M24 4c2 0 3 3 3 6v8l16 10v5l-16-5v9l5 4v3l-8-2-8 2v-3l5-4v-9L5 33v-5l16-10v-8c0-3 1-6 3-6z" fill="#5B87A8" stroke="#2E2C29" stroke-width="2" stroke-linejoin="round"/></svg>',
  `<svg viewBox="0 0 48 48">${FOOD_ARTS.ramen}</svg>`,
  '<svg viewBox="0 0 48 48"><path d="M9 17h30l3 25H6z" fill="#D9675A" stroke="#2E2C29" stroke-width="2" stroke-linejoin="round"/><path d="M17 22v-8a7 7 0 0 1 14 0v8" fill="none" stroke="#2E2C29" stroke-width="2.500"/></svg>',
  `<svg viewBox="0 0 48 48">${ICON_ARTS.find(x => x.k === 'market')?.svg || ''}</svg>`,
]
export const speaker = (off: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${off ? '<path d="M16 9l6 6m0-6l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : '<path d="M16 9q3 3 0 6m2.500-9q6 6 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`;

