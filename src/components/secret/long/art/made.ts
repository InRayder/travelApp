/** 請 Claude 寫的長篇、《下雨才賣的餅》：郵票、海報、封面，用選到的場景和造型拼出來 */
import type { LongScene } from '../../../../../shared/longBook'
import type { MoodName } from '../../../../../shared/scriptBook'
import { escapeHtml } from '../../../../utils/escapeHtml'
import type { MadeLook } from '../../../../utils/secretAward'
import { lookArt } from '../../scriptArt'
import { longImg } from '../images'
import { CHAPTERS, KAI, allRight, bird, ems, li, nid, pa, perf, re, tx, type AwardText, type LongArt } from './kit'

export const SCENE: Record<LongScene, string> = { 海邊: 'sea', 老街: 'street', 神社: 'shrine', 車站: 'station', 水族館: 'aqua', 市場: 'market', 城市夜景: 'night', 博物館: 'museum', 公園: 'park', 山頂: 'peak', 旅館: 'inn', 雪地: 'snow', 城堡: 'castle', 庭園: 'garden', 小河: 'river', 草原: 'grass', 泉水: 'spring' }
const TONE: Record<MoodName, [string, string, string]> = { 溫馨: ['#B7552F', '#F7EBD2', '#8E3E20'], 搞笑: ['#1F7A74', '#FBE9BF', '#155C58'], 懸疑: ['#27325C', '#EFE3C6', '#1A2344'] }
/** 上好筆觸的角色：腳在 (x,y)，w 是整張圖的寬。原圖 344×368，腳在 (172,352) */
const PD = (doll: string, x: number, y: number, w: number, f = false) => `<image href="${doll}" width="344" height="368" transform="translate(${x} ${y}) scale(${(f?-1:1)*w/344} ${w/344}) translate(-172 -352)"/>`;
const SHADE = (x: number, y: number, w: number) => `<ellipse cx="${x}" cy="${y}" rx="${w*.23}" ry="${w*.04}" fill="#1A1626" opacity=".28"/>`;
/** 換成這本的圖：場景 i 是第幾章，key 是招牌場景 */
export function madeArt(B: MadeLook): LongArt {
 const scn = (i: number | 'key') => longImg(`s_${i === 'key' ? B.key || SCENE[B.sc[5]] : SCENE[B.sc[i]]}`), doll = (r: number) => longImg(`d${B.lk[r]}`)
 /* 六格：底圖就是同一張場景的褪色版，所以郵票和底圖接在一起；角色、影子跑出框外 */
 function sheet(d: AwardText): string {const id=nid('m'),N=CHAPTERS,W=250,H=212,P=[[26,166],[324,204],[26,418],[324,456],[26,670],[324,708]],S=300,k=S/1050,HH=S*1485/1050;let h='',over='';
 const at = (x: number, y: number) => [x+W/2-S/2,y+H-34-1236*k],GO=[[0],[1],[2],[3],[0,1],[0,1,2,3]];
 h+=`<defs><filter id="${id}f" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".17 .3 .1 0 .38 .16 .29 .1 0 .35 .14 .26 .09 0 .29 0 0 0 1 0"/></filter><radialGradient id="${id}r"><stop offset=".62" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>${re(0,0,600,960,'#DCCFB2')}`;
 P.forEach(([x,y],i)=>{const[X,Y]=at(x,y);h+=`<mask id="${id}m${i}"><ellipse cx="${x+W/2}" cy="${y+H/2-6}" rx="205" ry="185" fill="url(#${id}r)"/></mask><g mask="url(#${id}m${i})" filter="url(#${id}f)"><image href="${scn(i)}" x="${X-S*.14}" y="${Y-HH*.14*.9}" width="${S*1.28}" height="${HH*1.28}"/></g>`});
 h+=li('M150 385C300 400 250 420 444 424S560 470 330 520 60 560 150 636 300 660 444 676 560 730 330 776 60 820 150 892 330 930 444 926','#7A6A58',5,'stroke-dasharray="2 15" opacity=".65"');
 h+=pa('M0 0H600V118l-36 9-40-9-38 10-44-9-40 9-46-10-38 9-44-8-40 9-46-10-38 9-40-8-44 9-40-9-26 8z','#FFFDF6');
 P.forEach(([x,y],i)=>{const v=d.got[i];if(!v){h+=`<rect x="${x+4}" y="${y+4}" width="${W-8}" height="${H-8}" fill="#FFFDF6" fill-opacity=".3" stroke="#FFFDF6" stroke-width="3" stroke-dasharray="8 8"/>`+tx(x+W/2,y+H/2+8,`第${N[i]}章`,26,'#5E4F3C',{f:KAI});return}
  const[X,Y]=at(x,y);h+=`<clipPath id="${id}${i}"><rect x="${x+9}" y="${y+9}" width="${W-18}" height="${H-42}"/></clipPath>`+perf(x+5,y+5,W-10,H-10)+`<g clip-path="url(#${id}${i})"><image href="${scn(i)}" x="${X}" y="${Y}" width="${S}" height="${HH}"/></g>`;
  const g=GO[i],n=g.length,w=n>2?76:n>1?100:118;over+=g.map((r,j)=>{const cx=n>2?x+45+j*54:n>1?x+(i%2?70:W-150)+j*86:i%2?x+34:x+W-34;return SHADE(cx,y+H-32,w)+PD(doll(r),cx,y+H-31,w,n>2?j>1:n>1?!!j:!(i%2))}).join('');
  const t=B.ch[i],L=n===1&&i%2;over+=L?tx(x+W-15,y+H-10,t,17,'#2E2C29',{a:'end',b:900})+tx(x+W-24-17*[...t].length,y+H-11,`第${N[i]}章`,13,'#7A6A58',{a:'end',b:500}):tx(x+15,y+H-11,`第${N[i]}章`,13,'#7A6A58',{a:'start',b:500})+tx(x+62,y+H-10,t,17,'#2E2C29',{a:'start',b:900});
  if(v===2)over+=allRight(x+W-20,y+20)});
 h+=over+tx(32,62,B.t,44,'#2E2C29',{a:'start',f:KAI,w:420})+tx(34,96,`${d.names}　${d.city}　${d.date}`,17,'#7A6A58',{a:'start',b:500,w:530});
 return`<svg viewBox="0 0 600 960" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="六張郵票，收集到 ${d.got.filter(Boolean).length} 張">${h}</svg>`}
/* 一般版：一個大窗戶，四個人排排站 */
 function plain(d: AwardText): string {const[c,p,k]=TONE[B.mood],id=nid('q');return`<svg viewBox="0 0 1050 1485" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="一般版海報：${escapeHtml(B.t)}"><clipPath id="${id}"><path d="M175 1010V560a350 350 0 0 1 700 0V1010z"/></clipPath>${re(0,0,1050,1485,c)}${[...Array(12)].map((_,i)=>re(i*96,0,3,1140,k)).join('')}
 <path d="M145 1040V560a380 380 0 0 1 760 0V1040z" fill="${k}"/><path d="M157 1028V560a368 368 0 0 1 736 0V1028z" fill="${p}"/><g clip-path="url(#${id})"><image href="${scn(B.key?0:2)}" x="105" y="${1010-1190*.8}" width="840" height="1188"/></g>
 ${re(0,1010,1050,475,p)}${re(0,1010,1050,14,k,'opacity=".25"')}${[[170,0],[405,0],[645,1],[880,1]].map(([x,f],r)=>`<ellipse cx="${x}" cy="1090" rx="92" ry="13" fill="${k}" opacity=".22"/>`+bird(lookArt(B.lk[r]),x+(f?14:-14),1090,1.22,!!f)).join('')}
 ${tx(525,108,B.sub,44,p,{sp:12,w:900})}${tx(525,1268,B.t,122,c,{f:KAI,w:960})}${tx(525,1352,`主演　${d.names}`,33,'#2E2C29',{w:940,b:900})}${tx(525,1404,`${d.city}　${d.date}`,25,'#6A5B4A',{w:900,b:500})}</svg>`}
/* 精美版：最後一章的滿版手繪，四個人站在最前面 */
const fancy = (d: AwardText) => {const id=nid('z');return`<svg viewBox="0 0 1050 1485" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="精美版手繪海報：${escapeHtml(B.t)}"><defs><linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12101E" stop-opacity=".78"/><stop offset="1" stop-color="#12101E" stop-opacity="0"/></linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12101E" stop-opacity="0"/><stop offset="1" stop-color="#12101E" stop-opacity=".82"/></linearGradient></defs><image href="${scn('key')}" width="1050" height="1485"/>${re(0,0,1050,430,`url(#${id}a)`)}${re(0,1180,1050,305,`url(#${id}b)`)}
 ${[[158,0,1268],[400,0,1290],[652,1,1290],[892,1,1268]].map(([x,f,y],r)=>SHADE(x,y,352)+PD(doll(r),x,y,352,!!f)).join('')}${tx(525,72,B.sub,34,'#FFE9B0',{sp:12,w:900})}<text x="525" y="212" font-size="${Math.min(132,940/Math.max(1,ems(B.t))).toFixed(0)}" fill="#FFF6DA" text-anchor="middle" font-family="${KAI}" font-weight="700" stroke="#1A1626" stroke-opacity=".5" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${escapeHtml(B.t)}</text>${tx(525,1402,`主演　${d.names}`,36,'#FFF6DA',{w:940,b:900})}${tx(525,1448,`${d.city}　${d.date}`,23,'#D8D4E4',{w:900,b:500})}</svg>`};
 return { sheet, plain, fancy }
}
/** 封面：四個人站在第一個場景前面 */
export function madeHero(B: MadeLook): string {
 return `<svg viewBox="0 420 1050 980" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><image href="${longImg(`s_${B.key || SCENE[B.sc[0]]}`)}" width="1050" height="1485"/>${[[170, 0], [405, 0], [645, 1], [880, 1]].map(([x, f], r) => SHADE(x, 1236, 330) + PD(longImg(`d${B.lk[r]}`), x, 1236, 330, !!f)).join('')}</svg>`
}
