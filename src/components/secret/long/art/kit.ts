/**
 * 長篇劇本殺紀念品共用的小工具：一行字、角色、幾樣道具。全部回傳 SVG 字串。
 * 名字、城市、片名是使用者或 Claude 打的，一律跳脫。
 */
import { escapeHtml } from '../../../../utils/escapeHtml'
import { own } from '../../art'

export const SANS = "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif", KAI = "'LXGW WenKai TC','BiauKai',serif"
/** 郵票小全張、海報上的字。got：六張郵票，0 還沒走到、1 走完、2 全對 */
export interface AwardText { got: number[]; names: string; city: string; date: string }
export interface LongArt { sheet(d: AwardText): string; plain(d: AwardText): string; fancy(d: AwardText): string }

let id = 0
/** 同一頁有好幾張圖，裡面的 id 不能重複 */
export const nid = (p: string) => `lg${p}${++id}_`
export const ems = (s: string) => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? .56 : 1), 0)
/** a 對齊、b 粗細、f 字型、w 最大寬度（放不下就縮小）、sp 字距 */
export interface TextMore { a?: 'start' | 'end'; b?: number; f?: string; w?: number; sp?: number }
export const tx = (x: number, y: number, t: string, size: number, fill: string, o: TextMore = {}) => `<text x="${x}" y="${y}" font-size="${o.w ? Math.min(size, (o.w - (o.sp || 0) * [...t].length) / Math.max(1, ems(t))).toFixed(1) : size}" fill="${fill}" text-anchor="${o.a || 'middle'}" font-family="${o.f || SANS}" font-weight="${o.b || 700}"${o.sp ? ` letter-spacing="${o.sp}"` : ''}>${escapeHtml(t)}</text>`
/** 角色站在 x、y，doll 是 dollSvg 畫好的 */
export const bird = (doll: string, x: number, y: number, k: number, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k}) translate(-100 -203)">${own(doll.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/ class="[^"]*"/g, ''))}</g>`
/** 「全對」的章 */
export const allRight = (x: number, y: number) => `<g transform="translate(${x} ${y}) rotate(-14)">${ci(0, 0, 22, '#D1483F', 'stroke="#FFFDF6" stroke-width="3"')}${tx(0, 6, '全對', 17, '#FFFDF6', { b: 900 })}</g>`
export const CHAPTERS = '一二三四五六'

export const pa = (d: string, f: string, o = '') => `<path d="${d}" fill="${f}" ${o}/>`,li = (d: string, c: string, w: number, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`,re = (x: number, y: number, w: number, h: number, f: string, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`,ci = (x: number, y: number, r: number, f: string, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
/** 移到 x、y，放大 s 倍，轉 r 度 */
export const g_ = (x: number, y: number, s: number, h: string, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${h}</g>`;
/** 鐘面：h 點 m 分 */
export const face = (x: number, y: number, r: number, h: number, m: number) => {const A=(h+m/60)*Math.PI/6,M=m*Math.PI/30,p = (a: number, k: number) => `${(x+Math.sin(a)*r*k).toFixed(1)} ${(y-Math.cos(a)*r*k).toFixed(1)}`;return ci(x,y,r,'#FBF0D2',`stroke="#C8923F" stroke-width="${r*.16}"`)+[...Array(12)].map((_,i)=>li(`M${p(i*Math.PI/6,.8)}L${p(i*Math.PI/6,.66)}`,'#3A2620',r*.06)).join('')+li(`M${x} ${y}L${p(A,.45)}`,'#3A2620',r*.11)+li(`M${x} ${y}L${p(M,.68)}`,'#3A2620',r*.075)+ci(x,y,r*.09,'#3A2620')};
/** 大立鐘 */
export const tclock = (x: number, y: number, s: number) => g_(x,y,s,pa('M-34-190Q-34-216 0-224 34-216 34-190V0H-34z','#8E5230')+re(-40,-8,80,10,'#4A281F')+re(-38,-134,76,8,'#5E3322')+face(0,-164,26,12,0)+re(-21,-118,42,98,'#2B1A1E','rx="2"')+li('M0-118V-52','#D9A850',2.500)+ci(0,-46,11,'#E8B957'));
/** 燈籠 */
export const lant = (x: number, y: number, s: number, t = 30) => li(`M${x} ${y-16*s}v-${t}`,'#3A2019',2.500*s)+`<ellipse cx="${x}" cy="${y}" rx="${13*s}" ry="${17*s}" fill="#FF9A4A"/><ellipse cx="${x}" cy="${y}" rx="${7*s}" ry="${12*s}" fill="#FFE9A8"/>`+re(x-7*s,y-19*s,14*s,5*s,'#3A2019')+re(x-7*s,y+14*s,14*s,5*s,'#3A2019');
/** 一雙鞋 */
export const shoe = (x: number, y: number, s: number, c: string, old = false) => g_(x,y,s,[-13,13].map(X=>pa(`M${X-10} 0Q${X-12}-27 ${X-5}-42H${X+5}Q${X+12}-27 ${X+10} 0Q${X} 5 ${X-10} 0z`,c,'stroke="#2B1A1E" stroke-width="2"')+`<ellipse cx="${X}" cy="-36" rx="5.500" ry="6.500" fill="#1B1218"/>`+(old?li(`M${X-5}-20l10 3`,'#F3E3C2',2):'')).join(''));
export const kitty = (x: number, y: number, s: number) => g_(x,y,s,pa('M-60 0Q-84-90-34-136-40-168-44-200L-14-176Q6-182 26-176L54-200Q54-168 46-140 92-92 78 0Z','#3B3440')+li('M-22-146q10-9 20 0M14-146q10-9 20 0','#F6D88C',6)+li('M2-130l6 5 6-5','#F2A0A0',5)+li('M-30-128l-34-6M-30-120l-32 6M42-128l34-6M42-120l32 6','#C9C2CE',3));
/** 一碗湯，up 是熱氣多高 */
export const soup = (x: number, y: number, s: number, up = 0) => (up?li(`M${x-8*s} ${y-20*s}q-14-22 0-${up/3}t0-${up/3}M${x+9*s} ${y-20*s}q14-20 0-${up/3.4}t2-${up/3.6}`,'#FFF8E6',6*s,'opacity=".8"'):'')+pa(`M${x-34*s} ${y-14*s}q2 34 34 35 32-1 34-35z`,'#B0382B')+`<ellipse cx="${x}" cy="${y-14*s}" rx="${34*s}" ry="${9*s}" fill="#5E2018"/><ellipse cx="${x}" cy="${y-13*s}" rx="${29*s}" ry="${6.500*s}" fill="#F0B050"/>`+pa(`M${x-8*s} ${y-14*s}q8-6 16 0-8 5-16 0z`,'#F47A2A');
/** 積雪的杉樹 */
export const spruce = (x: number, y: number, h: number, c = '#173F45', s = '#EAF2F5') => [0,1,2,3].map(i=>{const t=y-h+i*h*.2,w=h*(.13+i*.075),b=t+h*.36;return pa(`M${x} ${t}L${x+w} ${b}Q${x} ${b-h*.05} ${x-w} ${b}Z`,c)+pa(`M${x} ${t}L${x+w*.6} ${t+h*.19}Q${x} ${t+h*.13} ${x-w*.55} ${t+h*.19}Z`,s)}).join('')+re(x-h*.025,y-h*.05,h*.05,h*.08,'#3A2019');
/** 雪花 */
export const flk = (l: number[][], x: number, y: number) => l.map(([a,b,r])=>ci(x+a,y+b,r,'#fff')).join('');
/** 郵票的齒孔 */
export const perf = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FFFDF6" stroke="#FFFDF6" stroke-width="8" stroke-linecap="round" stroke-dasharray="0 11.500"/>`;
