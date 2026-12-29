/** 《少了一個人的合照》的影片。左邊那個人的聲音，只有好結局才會出現 */
import type { LongPlay } from '../../../../../shared/longBook'
import { thenOf } from '../../../../utils/longGame'
import { artOf, ease, fr, ready, rnd, type LongFilm, type Reel } from './engine'
import type { Note } from './music'

const reels: Record<string, Reel> = {
 open:{song:'made',s:[
  {e:'現在',im:'a1',d:10.5,a:[1.02,525,860],b:[1.6,640,1130],x:['lamp'],c:[[.8,'你們四個人，都收到一封信。'],[4.2,'信裡有一張舊照片。'],[7.2,'最左邊，被剪掉了。']]},
  {e:'二十年前',im:'a2',d:11,a:[1.35,525,900],b:[1.02,525,860],x:['sun','gull'],c:[[.8,'那一年，五個人一起出門旅行。'],[4.2,'領隊、攝影師、護理師、'],[6.6,'年紀最小的客人，還有司機。']]},
  {e:'二十年前',im:'b5',d:9.5,a:[1.05,525,860],b:[1.22,640,820],x:['rain','beam','flash'],c:[[.8,'第五天晚上，颱風來了。'],[4.8,'隔天早上，車上只剩四個人。']]},
  {im:'w4',d:9,a:[1.18,525,980],b:[1.02,525,860],ty:.24,x:['dim','title'],c:[]}]},
 c0:{song:'made',s:[{e:'二十年前',im:'b1',d:8.5,a:[1.04,525,760],b:[1.32,525,1120],x:['sun','gull'],h:0,c:[[2.6,'碼頭邊，放著一個紅色鐵箱。'],[5.6,'五件雨衣，背後都寫著號碼。']]}]},
 c1:{song:'made',s:[{e:'二十年前',im:'b2',d:8.5,a:[1.4,330,1060],b:[1.03,525,860],x:['smoke'],h:1,c:[[2.6,'巴士在半山腰冒煙了。'],[5.6,'旁邊的雜貨店，貼著一張海報。']]}]},
 c2:{song:'made',s:[{e:'二十年前',im:'b3',d:8.5,a:[1.04,525,820],b:[1.4,680,960],x:['rain','lamp'],h:2,c:[[2.6,'老街，下了一整個下午的雨。'],[5.6,'麵店門口，掛著一件雨衣。']]}]},
 c3:{song:'made',s:[{e:'二十年前',im:'b4',d:8.5,a:[1.4,620,880],b:[1.03,525,880],x:['sun','gull'],h:3,c:[[2.6,'洗好的照片，掛在海邊吹風。'],[5.6,'其中一張，後來很有名。']]}]},
 c4:{song:'made',s:[{e:'二十年前',im:'b5',d:8.5,a:[1.04,525,820],b:[1.45,640,1080],x:['rain','beam','flash'],h:4,c:[[2.6,'旅館停電了。'],[5.2,'有人穿著雨衣，往燈塔走。']]}]},
 c5:{song:'made',s:[{e:'二十年前',im:'b6',d:8.5,a:[1.35,620,480],b:[1.03,525,860],x:['sun','steam'],h:5,c:[[2.6,'早上，雨停了。'],[5,'箱子空了，早餐多出一份。']]}]},
 win:{song:'made',s:[
  {e:'現在',im:'w1',d:11,a:[1.35,525,1200],b:[1.03,525,900],x:['lamp'],c:[[.8,'大家把藏了二十年的東西拿出來。'],[4.4,'一隻鞋子、一張紙條、一個底片盒。'],[7.8,'原來，每個人都以為是自己的錯。']]},
  {e:'二十年前',im:'w2',d:11,a:[1.03,525,820],b:[1.32,480,980],x:['beam'],sw:9,c:[[.8,'最後一晚，領隊掉進海裡。'],[4.2,'一艘漁船，救起穿 1 號雨衣的人。'],[7.8,'領隊沒有拿錢，也沒有跑掉。']]},
  {e:'現在',im:'w3',d:11,a:[1.4,430,1150],b:[1.03,525,860],x:['sun','gull'],c:[[.8,'領隊還活著，在小漁村住了二十年。'],[4.2,'作家寫的九本書，每一本都看完了。'],[7.8,'還寫了一封信，給你們四個人。']]},
  {e:'現在',im:'w4',d:19,a:[1.22,560,1050],b:[1.02,500,880],x:['sun','join'],also:['w5_f'],card:12.4,c:[[.8,'早上，你們走到巴士旁邊。'],[4.2,'左邊，空了一個位子。'],[7.2,'後面有人喊：「等一下，有我在。」'],[13.4,'五個人的合照。']]}]},
 lose:{song:'made',s:[
  {e:'現在',im:'w1',d:9.5,a:[1.03,525,900],b:[1.3,525,1150],x:['lamp'],c:[[.8,'最後一晚，大家說了很多。'],[3.8,'可是有幾件事，還是對不起來。'],[7,'沒有人再說話。']]},
  {e:'現在',im:'w4',d:11,a:[1.2,560,1000],b:[1.02,500,880],x:['sun','snap'],card:4.7,c:[[.8,'早上，你們在巴士旁邊拍了合照。'],[5.6,'左邊，還是空著。']]},
  {e:'現在',im:'a1',d:10.5,a:[1.03,525,900],b:[1.55,380,1130],x:['lamp'],c:[[.8,'回到家，信箱裡有第七封信。'],[4.4,'上面只寫了一句話：'],[6.8,'「再想想看。」']]}]}}
const glowAt = (g: CanvasRenderingContext2D, b: () => void) => {g.globalCompositeOperation='lighter';b();g.globalCompositeOperation='source-over'};
/** 相機快門：閃一下，畫面變成有白邊的照片 */
const shutter = (g: CanvasRenderingContext2D, u: number, at: number, W: number, H: number) => {const v=u-at;if(v<0)return;g.setTransform(1,0,0,1,0,0);const p=ease(v/.7),m=W*.045*p;g.fillStyle='#FFFDF6';g.fillRect(0,0,W,m);g.fillRect(0,0,m,H);g.fillRect(W-m,0,m,H);g.fillRect(0,H-m*2.6,W,m*2.6);if(v<.9){g.globalAlpha=(1-v/.9)**2;g.fillStyle='#fff';g.fillRect(0,0,W,H);g.globalAlpha=1}};
const fx: LongFilm['fx'] = (g, s, u, { blob, W, H }) => {const on = (n: string) => s.x.includes(n);
 if(on('beam')){const[X,Y]=s.im==='w2'?[900,350]:[716,336];glowAt(g,()=>blob(X,Y,330,'rgba(255,240,180,1)',.22+.16*Math.sin(u*1.7)))}
 if(on('gull'))for(let j=0;j<4;j++){const X=-80+fr(u*.045+j*.27)*1220,Y=430+j*54+Math.sin(u*1.1+j*2)*24-(s.im==='w3'?150:0),w=20+j*4,f=Math.sin(u*7+j*2)*9;g.strokeStyle='#FFFDF6';g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(X-w*1.8,Y-f);g.quadraticCurveTo(X-w*.7,Y-16-f,X,Y);g.quadraticCurveTo(X+w*.7,Y-16-f,X+w*1.8,Y-f);g.stroke()}
 if(on('smoke'))for(let m=0;m<9;m++){const f=fr(u*.17+m/9);blob(100-f*70+Math.sin(m*3+u)*18,1010-f*430,50+f*110,'rgba(244,241,234,1)',.62*Math.sin(f*Math.PI))}
 if(on('rain')){g.strokeStyle='#DCEBF5';g.lineCap='round';for(let j=0;j<130;j++){const l=1+j%3,Y=-60+fr(rnd(j+300)+u*(.75+l*.22))*1620,X=rnd(j)*1250-Y*.12;g.globalAlpha=.2+l*.14;g.lineWidth=1.3+l;g.beginPath();g.moveTo(X,Y);g.lineTo(X-l*9,Y+l*32);g.stroke()}g.globalAlpha=1}
 if(on('join')){const go=7.4,v=u-go;if(v>0){const a=ease(v/3.2),m=artOf('w5_f');if(ready(m))g.drawImage(m,-520*(1-a),a<1?-Math.abs(Math.sin(v*8))*24*(1-a*.5):0,1050,1485)}}
 if(on('flash')){const f=u%6.4-3.1,a=f>0&&f<.5?(1-f/.5)*(f>.12&&f<.2?.2:1):0;if(a){g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=a*.38;g.fillStyle='#E6F0FF';g.fillRect(0,0,W,H);g.restore()}}
 if(on('join')||on('snap'))shutter(g,u,on('join')?12.4:4.7,W,H)};
/** 主題曲〈有我在〉：吉他和口哨。口哨平常只從右邊出來，左邊空著；好結局領隊回來，左邊才有人跟著吹 */
const AIR: Note[] = [[0,67,1],[1,72,1],[2,76,2],[4,74,1.5],[5.5,72,.5],[6,71,2],[8,69,1],[9,72,1],[10,76,2],[12,74,1],[13,71,1],[14,67,2],[16,69,1],[17,72,1],[18,77,1.5],[19.5,76,.5],[20,76,1],[21,72,1],[22,67,2],[24,69,1],[25,74,1],[26,72,1],[27,69,1],[28,71,3],[32,67,1],[33,72,1],[34,76,2],[36,74,1.5],[37.5,76,.5],[38,79,2],[40,76,1],[41,72,1],[42,69,2],[44,71,1],[45,74,1],[46,71,2],[48,77,1],[49,76,1],[50,74,1],[51,72,1],[52,74,2],[54,71,1],[55,74,1],[56,72,4]],
 LOW: Note[] = [[0,64,1],[1,67,1],[2,72,2],[4,71,1.5],[5.5,69,.5],[6,67,2],[8,64,1],[9,69,1],[10,72,2],[12,71,1],[13,67,1],[14,64,2],[16,65,1],[17,69,1],[18,72,1.5],[19.5,72,.5],[20,72,1],[21,67,1],[22,64,2],[24,65,1],[25,69,1],[26,69,1],[27,65,1],[28,67,3],[32,64,1],[33,67,1],[34,72,2],[36,71,1.5],[37.5,72,.5],[38,74,2],[40,72,1],[41,69,1],[42,64,2],[44,67,1],[45,71,1],[46,67,2],[48,72,1],[49,72,1],[50,71,1],[51,69,1],[52,71,2],[54,67,1],[55,71,1],[56,67,4]],
 HARM = [[48,4],[43,4],[45,3],[40,3],[41,4],[48,4],[50,3],[43,4],[48,4],[43,4],[45,3],[40,3],[41,4],[43,4],[48,4],[48,4]];
const song: LongFilm['song'] = ({ nt, hz, pad, T, noise }, id) => {
 const pick = (t: number, m: number, v = .1, p = 0) => {nt(t,hz(m),1.5,v,'triangle',{lp:2400,wet:true,pan:p});nt(t,hz(m)*2.003,.5,v*.3,'sine',{pan:p})},
  whistle = (t: number, m: number, d: number, v: number, p: number) => {nt(t,hz(m+12),d*.96,v,'sine',{at:.07,hold:true,wet:true,pan:p});nt(t,hz(m+12)*1.004,d*.96,v*.4,'sine',{at:.1,hold:true,pan:p})},
  guitar = (t0: number, b: number, from: number, to: number, v = .1) => HARM.forEach(([r,th],i)=>{if(i<from||i>=to)return;const t=t0+(i-from)*4*b;[0,7,12,12+th,19,12+th,12,7].forEach((k,j)=>pick(t+j*b/2,r+k-(r>47&&j===0?12:0),v*(j?.62:1)))}),
  sing = (t0: number, b: number, from: number, to: number, v: number, p: number) => AIR.forEach(([q,m,d])=>{if(q>=from*4&&q<to*4)whistle(t0+(q-from*4)*b,m,d*b,v,p)}),
  waves = (a: number, b: number) => {for(let t=a;t<b-1;t+=4.6)noise(t,Math.min(4.4,b-t),620,.6,.035)},rain = (a: number, d: number, v = .05) => noise(a,d,2600,.5,v),wind = (a: number, d: number) => noise(a,d,430,1.4,.12,true);
 if(id==='open'){guitar(.4,.62,0,4,.09);sing(.4+8*.62,.62,2,4,.05,.6);waves(10.6,21.5);guitar(10.6,.62,4,8);sing(10.6,.62,4,8,.07,.6);rain(21.2,9.6,.07);wind(21.2,9.6);[45,41,40].forEach((m,i)=>pad(21.6+i*3,m,3.2,.07));[[22.4,67],[23.4,72],[25,75]].forEach(([t,m])=>whistle(t,m-12,1.2,.05,.6));guitar(31.2,.58,12,16);sing(31.2,.58,12,16,.08,.6)}
 else if(id==='win'){[45,41,38].forEach((m,i)=>pad(.3+i*3.5,m,3.8,.05));guitar(.8,.64,2,6,.07);sing(.8+8*.64,.64,4,6,.05,.6);waves(11,33);pad(11,41,5.6,.07);pad(16.4,43,5.6,.06);[[13,69],[14.2,72],[15.4,76],[18,74],[19.2,71]].forEach(([t,m])=>pick(t,m,.12));guitar(22,.66,4,8,.09);sing(22,.66,4,8,.07,.6);
  const b=.56,t0=33.4;guitar(t0,b,8,16,.11);sing(t0,b,8,16,.08,.6);LOW.forEach(([q,m,d])=>{const t=t0+(q-32)*b;if(q>=32&&t>=40.4)whistle(t,m,d*b,.075,-.6)})}
 else if(id==='lose'){guitar(.4,.7,2,5,.07);sing(.4,.7,2,4,.05,.6);waves(9.5,20);guitar(9.8,.66,8,12,.08);sing(9.8,.66,8,11,.06,.6);[[45,20.6],[41,23.6],[43,26.6]].forEach(([m,t])=>pad(t,m,3.2,.05));[[21,67],[22,72],[23,75],[27.6,67],[28.6,72]].forEach(([t,m])=>pick(t,m,.13))}
 else({c0(){waves(0,T);guitar(.3,.52,0,4);sing(.3,.52,0,4,.07,.6)},
  c1(){for(let i=0;i<14;i++){const r=[48,43,41,43][(i>>2)%4],t=.25+i*.56;nt(t,hz(r-(i%2?5:0)),.3,.16,'triangle');[12,16,19].forEach(n=>nt(t+.28,hz(r+n),.14,.04,'triangle'))}sing(.25,.28,4,11,.055,.6);noise(2.6,5.6,900,.7,.03,true)},
  c2(){rain(0,T,.06);guitar(.4,.6,2,5,.08);sing(.4+4*.6,.6,3,5,.05,.6)},
  c3(){waves(0,T);guitar(.25,.42,8,12);sing(.25,.42,8,12,.07,.6)},
  c4(){rain(0,T,.09);wind(0,T);pad(.2,33,T-.5,.09);[[2.7,64],[3.5,69],[5.3,68],[6.8,64]].forEach(([t,m])=>whistle(t,m-12,1,.05,.6))},
  c5(){waves(0,T);[[.5,67],[1.3,72],[2.1,76],[4.4,69],[5.2,72],[6.2,71]].forEach(([t,m])=>pick(t,m,.13));pad(.3,41,4,.045);pad(4.2,43,4,.045)} } as Record<string, () => void>)[id]?.()}
export const photoFilm = (b: LongPlay): LongFilm => ({
  t: b.t, sub: b.sub, ch: b.ch.map(c => c.t), when: b.ch.map((_, c) => thenOf(b, c)), reels, fx, song,
  sun: { a2: [850, 300], b1: [210, 300], b2: [300, 260], b4: [770, 280], b6: [700, 380], w3: [760, 520], w4: [220, 430] },
  lamps: { a1: [[780, 480]], b3: [[286, 640], [780, 640]], w1: [[250, 1000], [525, 940], [800, 1000]], w2: [[430, 860]] },
  steam: { b6: [[960, 1290]] },
})
