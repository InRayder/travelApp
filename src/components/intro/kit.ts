/** 影片插圖共用的小零件和動作。插圖座標 400×500，下緣貼齊畫面底部；背景往四周多畫，直式橫式都蓋得滿 */
/** [選擇器, 開始秒, 長度秒, 影格, 緩動] */
export type Move = [string, number, number, PropertyIndexedKeyframes, string]
export interface SceneDraft {
  id: string
  /** 長度（秒），都是 2 的倍數：換幕落在小節頭 */
  d: number
  /** 這一幕畫面最完整的時間，「減少動態效果」時拿來當靜態圖 */
  key: number
  bg: string
  ink: string
  big?: boolean
  /** 分享影片用：第一行小字、第二行大字加螢光筆，一眼只看到一個重點 */
  hot?: boolean
  /** 螢光筆的顏色，深色底或黃底時換掉 */
  mark?: string
  title: string[]
  sub?: string
  button?: string
  art: () => string
  moves: Move[]
}

/** 排進影片裡的一幕，t 是開始的秒數（films.ts 算） */
export interface Scene extends SceneDraft { t: number }

export const INK='#2E2C29',W='#FFFDF6',RED='#D64045',MU='#E6B422',NAVY='#2B4A6F';
export const at=(x:number,y:number,s:number,i:string,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${i}</g>`;
export const k=(c:string,i:string)=>`<g class="if-k ${c}">${i}</g>`; // 會動的一組，支點在自己中心
export const T=(x:number,y:number,t:string,z=16,f=INK,a='start')=>`<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="${a}">${t}</text>`;
export const R=(x:number,y:number,w:number,h:number,f:string,r=0,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
export const P=(d:string,f='none',s='',w=4,o='')=>`<path d="${d}" fill="${f}" ${s?`stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`:''} ${o}/>`;
export const C=(x:number,y:number,r:number,f:string)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
export const ground=(y:number,f:string)=>R(-1600,y,3600,1500,f);
export const cloud=(x:number,y:number,s:number)=>at(x,y,s,`<path d="M8 26a11 11 0 0 1 2-22 16 16 0 0 1 29-3 12 12 0 0 1 17 10 8 8 0 0 1 0 15z" fill="${W}"/>`);
export const heart=(x:number,y:number,s:number)=>at(x,y,s,P('M0 7C-14-3-9-13-3-11 0-10 0-7 0-7s0-3 3-4c6-2 11 8-3 18z',RED));
export const tick=(x:number,y:number,s=1)=>at(x,y,s,C(0,0,13,'#5E8C52')+P('M-6 0l4 5 8-9','none',W,3.6));
export const plane=(x:number,y:number,s:number)=>at(x,y,s,P('M-46 4c0-7 8-10 18-10h42c16 0 30 6 34 12-6 7-18 9-34 9h-40c-12 0-20-4-20-11z',W)+P('M-44 2l-10-22h11l16 16z',RED)+P('M-4 4l-20 26h13L18 6z','#D8D2C4')+P('M30 0c6 0 11 2 14 5H30z','#5B84B1')+C(-14,2,2.4,'#5B84B1')+C(-4,2,2.4,'#5B84B1')+C(6,2,2.4,'#5B84B1')+C(16,2,2.4,'#5B84B1'));
export const put=(svg:string,x:number,y:number,w:number,h:number)=>svg.replace(/^<svg /,`<svg x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" `);
export const suitcase=R(56,242,246,60,'#2F6E9E',14)+P('M56 262h246','none','#235A85',5)+P('M96 244v56M262 244v56','none','#7B4A3A',12,'style="stroke-linecap:butt"')+C(80,304,8,INK)+C(278,304,8,INK)+P('M70 196h218a14 14 0 0 1 14 14v32H56v-32a14 14 0 0 1 14-14z','#3A80B3')+P('M96 196v46M262 196v46','none','#7B4A3A',12,'style="stroke-linecap:butt"')+P('M160 242h38v8a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6z',MU);
export const pal=(s:string,c:string)=>s.replace(/#E6B422/g,c);

export const E={out:'cubic-bezier(.2,.8,.2,1)',back:'cubic-bezier(.3,1.7,.5,1)',in:'cubic-bezier(.6,0,.9,.4)',io:'cubic-bezier(.6,0,.3,1)',lin:'linear'};
/* 常用動作：[選擇器, 開始秒, 長度秒, 影格, 緩動] */
export const pop=(q:string,t:number,d=.45):Move=>[q,t,d,{transform:['scale(0)','scale(1)'],opacity:[0,1]},E.back];
export const drop=(q:string,t:number,y=-60,d=.5):Move=>[q,t,d,{transform:[`translateY(${y}px)`,'none'],opacity:[0,1]},E.back];
export const go=(q:string,t:number,d:number,a:string,b:string,e=E.io):Move=>[q,t,d,{transform:[a,b]},e];
export const show=(q:string,t:number,d=.2):Move=>[q,t,d,{opacity:[0,1]},E.lin];
export const press=(q:string,t:number):Move=>[q,t,.3,{transform:['none','scale(.86)','none']},E.io];
