/**
 * 長篇劇本殺的影片：兩層手繪圖，加上鏡頭移動、雪、光、熱氣。用時間 t 算出每一格，所以可以跳到任何一秒。
 * 每本的分鏡在 photoFilm.ts、innFilm.ts、madeFilm.ts，配樂在 music.ts。
 */
import { CHAPTERS } from '../art/kit'
import { longImg } from '../images'
import type { MusicKit } from './music'

type Cam = [zoom: number, x: number, y: number]
/** 一個鏡頭：im 圖、d 秒數、a 到 b 鏡頭怎麼移、c 字幕 [第幾秒, 文字]、x 特效 */
export interface Shot {
  im: string; d: number; a: Cam; b: Cam; c: [number, string][]; x: string[]
  /** 第幾章的標題 */ h?: number
  /** 左上角的時間，例如「二十年前」 */ e?: string
  /** 片名的高度 */ ty?: number
  /** 前景晃多大 */ sw?: number
  /** 第幾秒變成照片，字幕上方的陰影要拿掉 */ card?: number
  /** 還要用到的圖 */ also?: string[]
  /** 誰在畫面上（請 Claude 寫的才有） */ who?: number[]
  /** 只有一層 */ flat?: boolean
}
export interface Reel { song: string; s: Shot[] }
export interface FxKit { blob: (x: number, y: number, r: number, color: string, alpha: number) => void; W: number; H: number }
type Spots = Record<string, [number, number][]>
export interface LongFilm {
  t: string; sub: string; ch: string[]; when?: string[]
  /** open、c0 到 c5、win、lose */ reels: Record<string, Reel>
  sun: Record<string, [number, number]>; lamps: Spots; steam: Spots
  /** 前景比較近、會跟著放大的圖 */ near?: string[]
  /** 角色的圖 */ dolls?: string[]
  folks?: (g: CanvasRenderingContext2D, s: Shot, u: number) => void
  fx?: (g: CanvasRenderingContext2D, s: Shot, u: number, k: FxKit) => void
  /** 自己的曲子；沒有就照 Reel.song 用共用的 */ song?: (k: MusicKit, id: string) => void
}
const cache = new Map<string, HTMLImageElement>()
export function artOf(name: string): HTMLImageElement {
  let m = cache.get(name)
  if (!m) { m = new Image(); m.src = longImg(name); cache.set(name, m) }
  return m
}
export const ready = (m: HTMLImageElement) => m.complete && m.naturalWidth > 0
export const back = (s: Shot) => s.who ? s.im : `${s.im}_b`
/** 這支影片要用的圖，第一個鏡頭的排在最前面 */
export const reelImages = (F: LongFilm, id: string) => [...new Set(F.reels[id].s.flatMap(s => [back(s), ...(s.also || []), ...(s.who ? F.dolls || [] : s.flat ? [] : [`${s.im}_f`])]))]
export const lengthOf = (F: LongFilm, id: string) => F.reels[id].s.reduce((a, s) => a + s.d, 0)
/** 所有會寫在畫面上的字，用來先下載字型 */
export const reelText = (F: LongFilm, id: string) => F.t + F.sub + F.ch.join('') + (F.when || []).join('') + F.reels[id].s.flatMap(s => [s.e || '', ...s.c.map(c => c[1])]).join('') + `第${CHAPTERS}章`

const CAP = "'LXGW WenKai TC','BiauKai',serif"
/** 旅館五間房的窗戶 */
const ROOMW = [[298, 552, 120, 126], [456, 552, 120, 126], [624, 552, 120, 126], [192, 816, 150, 142], [702, 816, 150, 142]]
export const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t)
export const fr = (x: number) => x - Math.floor(x)
export const rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.5453)
const mixN = (a: number, b: number, t: number) => a + (b - a) * t
/** 畫第 t 秒的那一格，回傳字幕和字幕的透明度。圖放上面八成，字幕在下面，才不會蓋到重點 */
export function frame(g: CanvasRenderingContext2D, W: number, FH: number, F: LongFilm, id: string, t: number): [string, number] {
 const H=Math.round(FH*.8),L=F.reels[id].s;let T=0,i=0;while(i<L.length-1&&t>=T+L[i].d)T+=L[i++].d;const s=L[i],u=t-T,k=u/s.d;
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#0B1220';g.fillRect(0,0,W,FH);g.save();g.beginPath();g.rect(0,0,W,H);g.clip();
 const e=mixN(k,ease(k),.6),z=s.a.map((a,j)=>mixN(a,s.b[j],e)),base=Math.max(W/1050,H/1485),x=s.x,by=x.includes('bus')?Math.sin(u*9)*3+Math.sin(u*23)*1.500:0,bus=x.includes('drive');
 const cam = (p: number, dx = 0, dy = 0) => {const S=base*z[0]*p,hw=W/2/S,hh=H/2/S,cx=Math.min(1050-hw,Math.max(hw,z[1])),cy=Math.min(1485-hh,Math.max(hh,z[2]));g.setTransform(S,0,0,S,W/2-(cx+dx)*S,H/2-(cy+dy)*S)};
 const pic = (n: string) => {const m=artOf(n);if(ready(m))g.drawImage(m,0,0,1050,1485)};
 const b0=by?1.02:1;cam(b0,0,by);pic(back(s));
 const blob = (X: number, Y: number, r: number, c: string, a: number) => {const q=g.createRadialGradient(X,Y,0,X,Y,r);q.addColorStop(0,c);q.addColorStop(1,c.replace(/[\d.]+\)$/,'0)'));g.globalAlpha=a;g.fillStyle=q;g.fillRect(X-r,Y-r,2*r,2*r);g.globalAlpha=1};
 if(x.includes('moon'))blob(798,250,300,'rgba(255,246,214,1)',.1+.05*Math.sin(u*1.300));
 if(x.includes('sun'))blob(...(F.sun[s.im]||[500,330] as [number, number]),620,'rgba(255,240,190,1)',.2+.05*Math.sin(u*.9));
 // 前景：跟後景差一點點速度，人物輕輕呼吸
 if(s.who)F.folks?.(g,s,u);else if(!s.flat){if(bus){cam(1);g.save();g.translate(mixN(-210,330,ease(k)),Math.sin(u*11)*2+ease(k)*70);pic('e4_f');g.restore()}else{const near=!!F.near?.includes(s.im);cam(near?1+.07*k:1,near?0:Math.sin(u*.8)*1.500,near?0:Math.sin(u*2.200)*(s.sw||1.300));pic(`${s.im}_f`)}}
 cam(b0,0,by);
 if(x.includes('lamp'))for(const[j,[X,Y]]of(F.lamps[s.im]||[]).entries()){g.globalCompositeOperation='lighter';blob(X,Y,300,'rgba(255,170,70,1)',.13+.05*Math.sin(u*3+j*2)+.02*Math.sin(u*11+j));g.globalCompositeOperation='source-over'}
 if(x.includes('steam'))for(const[j,[X,Y]]of (F.steam[s.im]||[]).entries())for(let m=0;m<4;m++){const f=fr(u*.28+m/4+j*.13);blob(X+Math.sin(f*6+j+m)*14,Y-f*130,26+f*34,'rgba(255,248,230,1)',.2*Math.sin(f*Math.PI))}
 if(x.includes('key')){g.globalCompositeOperation='lighter';blob(560,1010,170,'rgba(255,214,110,1)',.32+.12*Math.sin(u*4));g.globalCompositeOperation='source-over'}
 F.fx?.(g,s,u,{blob,W,H});cam(b0,0,by);
 const dark = (r: number[], a: number) => {g.fillStyle=`rgba(24,20,38,${a})`;g.fillRect(r[0],r[1],r[2],r[3])};
 if(x.includes('rooms'))ROOMW.forEach((r,j)=>{const at=j===2?6.400:1+j*1.050-(j>2?1.05:0),v=1-ease((u-at)/.5);if(v>0)dark(r,.9*v);else if(u<at+1.600){g.globalCompositeOperation='lighter';blob(r[0]+r[2]/2,r[1]+r[3]/2,210,'rgba(255,200,100,1)',.5*(1-(u-at)/1.600));g.globalCompositeOperation='source-over'}});
 if(x.includes('oneroom'))ROOMW.forEach((r,j)=>j!==2&&dark(r,.9*ease((u-j*.3)/.8)));
 if(x.includes('notes'))for(let j=0;j<7;j++){const f=fr(u*.11+j/7),X=660-f*420+Math.sin(f*9+j)*40,Y=470-Math.sin(f*3)*210+j%3*50;g.globalAlpha=.85*Math.sin(f*Math.PI);g.fillStyle=g.strokeStyle='#FFE08A';g.save();g.translate(X,Y);g.rotate(Math.sin(f*8+j)*.25);g.beginPath();g.ellipse(0,0,15,11,-.35,0,7);g.fill();g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(13,-3);g.lineTo(13,-58);g.quadraticCurveTo(34,-50,32,-30);g.stroke();g.restore();g.globalAlpha=1}
 g.setTransform(1,0,0,1,0,0);
 if(x.includes('bell')){const n=u-1;if(n>0&&n<8.100){const f=fr(n/.9);g.globalCompositeOperation='lighter';g.globalAlpha=.16*(1-f);g.fillStyle='#FFE3A0';g.fillRect(0,0,W,H);g.globalAlpha=1;g.globalCompositeOperation='source-over'}}
 const sn=x.includes('storm')?170:x.includes('snow')?90:0,st=sn>100;for(let j=0;j<sn;j++){const l=1+j%3,sp=(st?.2:.055)*l,X=fr(rnd(j)+(st?-u*.16*l:Math.sin(u*.5+j)*.012*l+u*.006))*1.1*W-.05*W,Y=fr(rnd(j+500)+u*sp)*H*1.060-.03*H,r=l*H*.0014;g.globalAlpha=.34+l*.18;g.fillStyle=g.strokeStyle='#fff';if(st){g.lineWidth=r*1.300;g.beginPath();g.moveTo(X,Y);g.lineTo(X+r*9,Y-r*8);g.stroke()}else{g.beginPath();g.arc(X,Y,r,0,7);g.fill()}}g.globalAlpha=1;
 if(x.includes('dim')){g.fillStyle=`rgba(8,14,34,${.55*ease(u/2)})`;g.fillRect(0,0,W,H)}
 const M=Math.min(W,H*.62);
 if(x.includes('title')){const S=[...F.t],f=Math.min(M*.155,W*.86/(S.length*1.08));g.textAlign='center';g.textBaseline='middle';g.font=`${f}px ${CAP}`;S.forEach((c,j)=>{const v=ease((u-1.200-j*.550)/.9);g.globalAlpha=v;g.fillStyle='#FFF3D2';g.shadowColor='#0008';g.shadowBlur=f*.2;g.fillText(c,W/2+(j-(S.length-1)/2)*f*1.080,H*(s.ty||.42)+(1-v)*f*.25)});g.shadowBlur=0;g.globalAlpha=ease((u-4.600)/1);g.fillStyle='#F6CF6B';g.font=`${M*.046}px ${CAP}`;g.fillText(F.sub,W/2,H*(s.ty||.42)+f*1.050);g.globalAlpha=1}
 if(!(u>(s.card??1e9))){const q=g.createLinearGradient(0,H*.86,0,H);q.addColorStop(0,'rgba(11,18,32,0)');q.addColorStop(1,'rgba(11,18,32,1)');g.fillStyle=q;g.fillRect(0,H*.86,W,H*.14+1);}
 if(s.h!==undefined){const a=ease(u/.6)*(1-ease((u-2.100)/.5));if(a>0){g.globalAlpha=a*.62;g.fillStyle='#080C1A';g.fillRect(0,0,W,H);g.globalAlpha=a;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#F6CF6B';g.font=`${M*.055}px ${CAP}`;g.fillText(`第${CHAPTERS[s.h]}章${F.when?.[s.h]?`　${F.when[s.h]}`:''}`,W/2,H*.4);g.fillStyle='#FFF3D2';g.font=`${M*.135}px ${CAP}`;g.fillText(F.ch[s.h],W/2,H*.4+M*.13);g.globalAlpha=1}}
 if(s.e){const z=M*.047,w=(s.e.length+1.3)*z;g.globalAlpha=ease(u/.6);g.fillStyle=s.e==='現在'?'#1F5F7D':'#7A4A22';g.beginPath();g.roundRect(M*.04,M*.05,w,z*1.9,z*.45);g.fill();g.fillStyle='#FFF6DF';g.textAlign='center';g.textBaseline='middle';g.font=`${z}px ${CAP}`;g.fillText(s.e,M*.04+w/2,M*.05+z*.98);g.globalAlpha=1}
 const f=Math.min(1-ease(u/.55),1),o=ease((u-s.d+.55)/.55),fa=Math.max(f,o);if(fa>0){g.globalAlpha=fa;g.fillStyle='#0B1220';g.fillRect(0,0,W,H);g.globalAlpha=1}
 g.restore();let cap='',ca=0;s.c.forEach(([at,tx],j)=>{const en=j+1<s.c.length?s.c[j+1][0]:s.d-.2;if(u>=at&&u<en){cap=tx;ca=Math.min(ease((u-at)/.45),ease((en-u)/.3))}});return[cap,ca]}
