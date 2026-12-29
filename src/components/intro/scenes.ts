/** 開場影片的內容：14 幕 68 秒，配樂 120 BPM（一小節 2 秒，換幕都落在小節頭，要改時間請連 scripts/intro-music.py 一起改）。
 * 插圖座標 400×500，下緣貼齊畫面底部；背景往四周多畫，直式橫式都蓋得滿。阿琵和場景沿用 App 的插圖。 */
import { TD_BOOK, TD_CAMERA, TD_PALS, TD_PURSE, TD_RAINY, TD_TRAIN } from '../today/art'
import { AP_CHEER, AP_FLYING, AP_LOST, AP_SITTING } from '../mascot/apei'
import { doll, envBack, envFlap, envPocket, own, waxSeal } from '../secret/art'
import { dollInner, wearThumb } from '../mascot/doll'
import { badgeSvg } from '../../utils/badgeSvg'
import type { Outfit } from '../../utils/wardrobe'

/** [選擇器, 開始秒, 長度秒, 影格, 緩動] */
export type Move = [string, number, number, PropertyIndexedKeyframes, string]
export interface Scene {
  id: string
  /** 開始、長度（秒） */
  t: number
  d: number
  /** 這一幕畫面最完整的時間，「減少動態效果」時拿來當靜態圖 */
  key: number
  bg: string
  ink: string
  big?: boolean
  title: string[]
  sub?: string
  button?: string
  art: () => string
  moves: Move[]
}

/** 電車單獨一台；大樓和鐵軌單獨一段，橫式畫面往左補 */
const trainAt = TD_TRAIN.lastIndexOf('<g', TD_TRAIN.indexOf('td-rattle'))
const TRAIN_ONLY = TD_TRAIN.slice(trainAt, TD_TRAIN.indexOf('<path d="M456 192l110'))
const NIGHT_BACK = TD_TRAIN.slice(TD_TRAIN.indexOf('<g style="--p:-600px'), trainAt)

const INK='#2E2C29',W='#FFFDF6',RED='#D64045',MU='#E6B422',NAVY='#2B4A6F';
const at=(x:number,y:number,s:number,i:string,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${i}</g>`;
const k=(c:string,i:string)=>`<g class="if-k ${c}">${i}</g>`; // 會動的一組，支點在自己中心
const T=(x:number,y:number,t:string,z=16,f=INK,a='start')=>`<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="${a}">${t}</text>`;
export const R=(x:number,y:number,w:number,h:number,f:string,r=0,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
const P=(d:string,f='none',s='',w=4,o='')=>`<path d="${d}" fill="${f}" ${s?`stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`:''} ${o}/>`;
const C=(x:number,y:number,r:number,f:string)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const ground=(y:number,f:string)=>R(-1600,y,3600,1500,f);
const cloud=(x:number,y:number,s:number)=>at(x,y,s,`<path d="M8 26a11 11 0 0 1 2-22 16 16 0 0 1 29-3 12 12 0 0 1 17 10 8 8 0 0 1 0 15z" fill="${W}"/>`);
const heart=(x:number,y:number,s:number)=>at(x,y,s,P('M0 7C-14-3-9-13-3-11 0-10 0-7 0-7s0-3 3-4c6-2 11 8-3 18z',RED));
const tick=(x:number,y:number,s=1)=>at(x,y,s,C(0,0,13,'#5E8C52')+P('M-6 0l4 5 8-9','none',W,3.6));
const plane=(x:number,y:number,s:number)=>at(x,y,s,P('M-46 4c0-7 8-10 18-10h42c16 0 30 6 34 12-6 7-18 9-34 9h-40c-12 0-20-4-20-11z',W)+P('M-44 2l-10-22h11l16 16z',RED)+P('M-4 4l-20 26h13L18 6z','#D8D2C4')+P('M30 0c6 0 11 2 14 5H30z','#5B84B1')+C(-14,2,2.4,'#5B84B1')+C(-4,2,2.4,'#5B84B1')+C(6,2,2.4,'#5B84B1')+C(16,2,2.4,'#5B84B1'));
const put=(svg:string,x:number,y:number,w:number,h:number)=>svg.replace(/^<svg /,`<svg x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" `);
const suitcase=R(56,242,246,60,'#2F6E9E',14)+P('M56 262h246','none','#235A85',5)+P('M96 244v56M262 244v56','none','#7B4A3A',12,'style="stroke-linecap:butt"')+C(80,304,8,INK)+C(278,304,8,INK)+P('M70 196h218a14 14 0 0 1 14 14v32H56v-32a14 14 0 0 1 14-14z','#3A80B3')+P('M96 196v46M262 196v46','none','#7B4A3A',12,'style="stroke-linecap:butt"')+P('M160 242h38v8a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6z',MU);
const pal=(s:string,c:string)=>s.replace(/#E6B422/g,c);

const E={out:'cubic-bezier(.2,.8,.2,1)',back:'cubic-bezier(.3,1.7,.5,1)',in:'cubic-bezier(.6,0,.9,.4)',io:'cubic-bezier(.6,0,.3,1)',lin:'linear'};
/* 常用動作：[選擇器, 開始秒, 長度秒, 影格, 緩動] */
const pop=(q:string,t:number,d=.45):Move=>[q,t,d,{transform:['scale(0)','scale(1)'],opacity:[0,1]},E.back];
const drop=(q:string,t:number,y=-60,d=.5):Move=>[q,t,d,{transform:[`translateY(${y}px)`,'none'],opacity:[0,1]},E.back];
const go=(q:string,t:number,d:number,a:string,b:string,e=E.io):Move=>[q,t,d,{transform:[a,b]},e];
const show=(q:string,t:number,d=.2):Move=>[q,t,d,{opacity:[0,1]},E.lin];
const press=(q:string,t:number):Move=>[q,t,.3,{transform:['none','scale(.86)','none']},E.io];

export const SCENES:Scene[]=[
{id:'mess',t:0,d:4,key:2.6,bg:'#F3E7CA',ink:INK,title:['想去的地方','都散在截圖裡？'],
 art(){const it=(c:string,x:number,y:number,r:number,i:string)=>at(x,y,1,k('it '+c,i),r);
  return ground(436,'#E3CF9C')+at(92,238,1,AP_LOST)
 +it('i1',20,60,-9,R(0,0,72,118,INK,12)+R(5,6,62,106,'#CFE6EE',8)+C(48,34,10,'#F6CF57')+P('M5 78c18-16 40-16 62-2v28a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8z','#8FA177')+T(36,102,'截圖 128',10,W,'middle'))
 +it('i2',292,150,8,R(0,0,96,66,W,6)+P('M2 4l46 34L94 4','none','#CFC6B1',4)+C(80,50,11,RED)+T(80,54,'3',12,W,'middle'))
 +it('i3',126,44,3,R(0,0,132,84,W,6)+R(0,0,132,20,'#5E8C52',6)+P('M0 41h132M0 62h132M40 20v64M88 20v64','none','#D8D2C4',2)+T(8,15,'行程_最終版2',11,W)+T(6,36,'9:00',10)+T(46,36,'？？',10)+T(6,57,'午餐',10)+T(46,57,'待查',10,RED))
 +it('i4',298,40,-6,R(0,0,84,84,'#F6CF57',3)+T(42,38,'拉麵',19,INK,'middle')+T(42,62,'哪一間？',14,INK,'middle'))
 +it('i5',6,214,7,`<path d="M6 0h96a10 10 0 0 1 10 10v34a10 10 0 0 1-10 10H34L18 68l2-14H6a10 10 0 0 1-10-10V10A10 10 0 0 1 6 0z" fill="#8FBF7F"/>`+T(54,23,'這個好像不錯',13,INK,'middle')+T(54,42,'https://…',12,'#2B4A6F','middle'))
 +it('i6',356,278,10,P('M0-34a26 26 0 0 1 26 26c0 18-26 42-26 42s-26-24-26-42a26 26 0 0 1 26-26z',RED)+C(0,-8,10,W));},
 moves:[...[1,2,3,4,5,6].map((i,n)=>pop('.i'+i,.45+n*.42)),...[1,2,3,4,5,6].map((i,n):Move=>[`.i${i}`,3.35+n*.04,.4,{transform:['none',`translate(${[170,40,-110,-140,170,-170][n]}px,${[300,330,190,310,140,110][n]}px) scale(.05)`],opacity:[1,1]},E.in])]},

{id:'logo',t:4,d:4,key:2.2,bg:'#CFE6EE',ink:INK,big:true,title:['Easy Trip'],sub:'跟阿琵走一趟',
 art(){return ground(410,'#7FB2D6')+P('M-1600 410h3600','none','#A9D3DD',10)+P('M250 412c20-40 60-54 96-40 40-22 90-6 110 40z','#8FA177')+P('M-120 412c30-30 70-30 110 0z','#A9C48F')
  +`<g style="--p:-420px;animation:ap-drift 16s linear infinite">${cloud(20,70,1.5)+cloud(300,160,1.1)+cloud(440,70,1.5)+cloud(720,160,1.1)+cloud(-120,160,1.1)}</g>`
  +P('M-1600 452C-300 452 30 420 110 280','none',MU,9,'pathLength="1" stroke-dasharray="1" class="ln"')
  +k('pl',plane(76,96,1.1))+k('ap',at(96,150,1,`<g class="ap-lift">${AP_FLYING}</g>`,-8));},
 moves:[['.ln',.1,1.1,{strokeDashoffset:[1,0]},E.out],go('.ap',.1,1.3,'translate(-1000px,300px)','none',E.out),go('.pl',.5,1.6,'translate(-1050px,60px)','none',E.out),go('.ap',3.3,.7,'none','translate(420px,-160px)',E.in),go('.pl',3.2,.8,'none','translate(480px,-80px)',E.in)]},

{id:'ai',t:8,d:4,key:3.4,bg:NAVY,ink:W,title:['回答 5 題','AI 排好整趟'],sub:'不想用 AI，也能五步自己排',
 art(){const tk=(c:string,y:number,d:string,p:string,t1:string,t2:string)=>k('tk '+c,R(28,y,344,84,W,12)+C(28,y+42,10,NAVY)+C(372,y+42,10,NAVY)+P(`M112 ${y+12}v60`,'none','#D8D2C4',3,'stroke-dasharray="1 8"')+T(70,y+36,'Day',15,'#8A857A','middle')+T(70,y+63,d,27,INK,'middle')+T(128,y+36,p,21)+T(128,y+63,t1,14,'#6B655B')+T(260,y+63,t2,14,'#6B655B'))+k('ck'+c.slice(-1),tick(340,y+26,1.05));
  const chip=(c:string,x:number,y:number,w:number,t:string,f:string)=>k('cp '+c,R(x,y,w,38,f,19)+T(x+w/2,y+26,t,18,INK,'middle'));
  return ground(456,'#223C5B')+tk('t1',110,'1','福岡','11:40 抵達','¥3,960')+tk('t2',206,'2','由布院','9:15 出發','¥5,200')+tk('t3',302,'3','門司港','10:05 出發','¥4,100')
  +chip('c1',30,20,100,'去福岡','#F6CF57')+chip('c2',140,20,80,'5 天','#A9D3DD')+chip('c3',230,20,140,'機票訂好了','#F2B8A8')+chip('c4',60,68,120,'三個朋友','#BFD8AE')+chip('c5',192,68,150,'拉麵、慢慢玩',W)
  +k('ap',at(244,374,.6,AP_CHEER));},
 moves:[...[1,2,3,4,5].map((i,n)=>pop('.c'+i,.25+n*.24,.35)),...[1,2,3,4,5].map((i,n):Move=>[`.c${i}`,1.7+n*.04,.35,{transform:['none','translateY(130px) scale(.4)'],opacity:[1,0]},E.in]),
  ...[1,2,3].map((i,n)=>drop('.t'+i,1.85+n*.25,-90)),...[1,2,3].map((i,n)=>pop('.ck'+i,2.25+n*.25,.3)),go('.ap',.2,.6,'translateY(180px)','none',E.back)]},

{id:'claude',t:12,d:4,key:3.4,bg:'#F2C9A0',ink:INK,title:['跟 Claude 聊聊','也能排好一趟'],sub:'訂單、收據、會話句，也能請它放進來',
 art(){// 左右兩句話，再送來整趟：看過、按「建立行程」才會有
  const day=(i:number,n:string,t:string)=>k('dy y'+i,R(18,0+i*50,308,42,'#F3EBD8',10)+T(32,27+i*50,'Day '+(i+1),15,'#8A857A')+T(92,28+i*50,n,18)+T(312,27+i*50,t,14,'#6B655B','end'));
  return ground(462,'#D9A673')
  +k('me',R(96,8,284,50,NAVY,20)+P('M340 50l22 22-2-30z',NAVY)+T(238,40,'想泡溫泉、看海，幫我排 3 天',18,W,'middle'))
  +k('pg',at(28,82,1,R(0,0,344,254,W,16)+T(20,36,'九州溫泉 3 天',22)+T(324,35,'Claude 排的',14,'#8A857A','end')))
  +at(28,136,1,day(0,'福岡、柳川','4 站')+day(1,'由布院、金鱗湖','5 站')+day(2,'門司港、海響館','4 站'))
  +k('bt',R(46,290,308,38,MU,19)+T(200,316,'建立行程',19,INK,'middle'))
  +k('ap',at(20,336,.66,AP_CHEER))
  +k('ok',R(170,366,200,44,W,20)+P('M180 384l-18 14 26 2z',W)+T(270,395,'看過、按了才會建立',18,INK,'middle'));},
 moves:[['.me',.3,.4,{transform:['translate(80px,20px) scale(.4)','none'],opacity:[0,1]},E.back],drop('.pg',.95,60),...[0,1,2].map((i):Move=>['.y'+i,1.3+i*.22,.35,{transform:['translateX(-40px)','none'],opacity:[0,1]},E.out]),pop('.bt',2),press('.bt',2.55),go('.ap',.4,.5,'translateY(200px)','none',E.back),pop('.ok',2.75,.35)]},

{id:'vote',t:16,d:4,key:2.7,bg:'#F2B8A8',ink:INK,title:['想去哪？','大家一起投票'],sub:'兩個人同時改，也會合在一起',
 art(){const cd=(c:string,x:number,y:number,n:string,v:string,b:string)=>k('cd '+c,at(x,y,1,R(0,0,112,140,W,10)+b+T(12,104,n,18)+heart(20,124,.9)+T(34,129,v,15,RED)));
  const sky=(f:string,i:string)=>R(7,7,98,72,f,6)+i;
  return cd('c1',12,40,'由布院','3 票',sky('#A9D3DD',P('M7 70l28-34 18 18 16-22 36 40v1a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6z','#8FA177')+C(88,24,7,'#F6CF57')))
  +cd('c2',144,40,'中洲屋台','2 票',sky(NAVY,R(22,42,68,30,'#7B4A3A',2)+P('M18 42h76l-7-16H25z',RED)+C(36,54,6,'#F6CF57')+C(76,54,6,'#F6CF57')))
  +cd('c3',276,40,'門司港','1 票',sky('#F6CF57',P('M7 62h98v11a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6z','#2F6E9E')+P('M32 62h50l-7 12H40z',W)+P('M56 60V28l20 28z',RED)))
  +k('ad',at(70,30,1,R(-52,-16,104,32,INK,16)+T(0,6,'排進 Day 2',16,W,'middle')))
  +R(-1600,498,3600,900,'#7B4A3A')+at(4,186,1.38,TD_PALS)+ground(500,'#7B4A3A')
  +[0,1,2,3,4,5].map(i=>k('h h'+i,heart([88,170,258,104,190,240][i],300,1.5))).join('');},
 moves:[...[1,2,3].map((i,n):Move=>[`.td-p${i}`,.3+n*.3,.5,{transform:['translateY(92px)','none']},E.back]),['.td-heart',.1,.1,{opacity:[0,0]},E.lin],...[1,2,3].map((i,n)=>drop('.c'+i,.25+n*.18,-70)),
  ...[0,1,2,3,4,5].map((i):Move=>[`.h${i}`,1.2+i*.2,.8,{transform:['translateY(20px) scale(.4)',`translate(${[-20,0,30,-30,-110,-170][i]}px,-150px) scale(1)`],opacity:[0,1,1,0]},E.out]),go('.c1',2.4,.35,'none','scale(1.13)',E.back),pop('.ad',2.5)]},

{id:'rail',t:20,d:6,key:4.4,bg:'#F3CE7A',ink:INK,title:['怎麼搭、幾點到','都接好了'],sub:'周遊券划不划算，也幫你算',
 art(){const st=(c:string,x:number,y:number,n:string,t:string)=>k('st '+c,C(x,y,13,W)+C(x,y,7,RED))+k('sn '+c+'n',T(x+24,y-1,n,20)+T(x+24,y+20,t,14,'#7A5B14'));
  const line='M-1600 36H22Q50 36 50 64V432';
  return P(line,'none','#C99A3A',16)+P(line,'none',W,7,'pathLength="1" stroke-dasharray="1" class="ln"')
  +st('s1',50,84,'福岡機場','11:40 地鐵 1 號月台')+st('s2',50,166,'博多','11:46 換特急')+st('s3',50,248,'由布院','14:20 到')
  +k('ps',at(226,150,1.05,R(0,0,146,96,RED,10)+R(6,6,134,84,W,7)+T(73,34,'周遊券 3 日',17,INK,'middle')+P('M16 46h114','none','#D8D2C4',2)+T(18,70,'單買合計',12,'#6B655B')+P('M80 66h44','none','#6B655B',2)+T(80,71,'¥18,400',12,'#6B655B'),6))
  +k('ok',at(326,252,1.05,R(-46,-17,92,34,RED,8)+T(0,7,'比較省',19,W,'middle'),-10))
  +ground(440,'#C98F3C')+R(-1600,432,3600,10,INK)+k('tr',at(-62,216,1.02,TRAIN_ONLY));},
 moves:[['.ln',.2,2.2,{strokeDashoffset:[1,0]},E.io],pop('.s1',.5),show('.s1n',.6),pop('.s2',1.1),show('.s2n',1.2),pop('.s3',1.8),show('.s3n',1.9),go('.tr',.2,2.6,'translateX(-1300px)','none',E.out),['.ps',2.9,.6,{transform:['translate(260px,-60px) rotate(30deg)','none'],opacity:[0,1]},E.out],pop('.ok',3.75,.35),go('.tr',5.1,.9,'none','translateX(1000px)',E.in)]},

{id:'pocket',t:26,d:4,key:3.4,bg:'#BFD8AE',ink:INK,title:['印一張 A4','折成口袋書'],sub:'手機沒電也看得到，每個人都不一樣',
 art(){// 一張紙八格：上半往下折、左右收起來，變成三本小書
  const ic=[P('M10 34l14-18 10 10 8-12 18 20z','#8FA177')+C(56,14,5,'#F6CF57'),P('M14 12h40M14 22h40M14 32h26','none','#CFC6B1',4),R(18,10,34,26,'#A9D3DD',4)+P('M18 30l12-10 10 8 12-10v14H18z','#2F6E9E'),P('M35 8l8 16 18 2-13 12 3 17-16-8-16 8 3-17L9 26l18-2z',MU,'',4,'transform="translate(9 2) scale(.72)"'),
   C(35,24,13,'#F2B8A8')+P('M29 24h12M35 18v12','none',RED,4),P('M12 40c14-26 28 4 46-28','none',RED,3,'stroke-dasharray="1 6"')+C(12,40,4,RED)+C(58,12,4,RED),R(14,10,18,14,'#F6CF57',3)+R(38,10,18,14,'#CFE6EE',3)+R(14,28,18,14,'#BFD8AE',3)+R(38,28,18,14,'#F2B8A8',3),heart(35,26,1.1)];
  const half=(a:number)=>R(0,0,336,122,W)+[0,1,2,3].map(i=>at(i*84+7,30,1,ic[a+i])+T(i*84+42,108,String(a+i+1),12,'#8A857A','middle')).join('')+P('M84 0v122M168 0v122M252 0v122','none','#CFC6B1',2,'stroke-dasharray="6 6"');
  const book=(c:string,x:number,y:number,r:number,z:number,f:string,on:Outfit,n:string)=>at(x,y,z,k('bo '+c,R(8,6,132,186,'#FFFFFF',4)+R(4,3,132,186,'#E9E2D2',4)+R(0,0,132,186,f,5)+R(0,0,9,186,'#2E2C29',4,'opacity=".18"')+R(20,14,96,46,W,4)+T(68,34,'九州溫泉',17,INK,'middle')+T(68,52,n,13,'#6B655B','middle')+at(17,72,.52,dollInner(on))),r);
  return ground(456,'#8FA177')+k('dn',at(32,190,1,half(4)+P('M0 0h336','none','#CFC6B1',2,'stroke-dasharray="6 6"')))+k('up',at(32,68,1,half(0)))
  +book('b1',8,184,-9,1.02,'#5B84B1',{hat:'cap',body:'denim'},'阿凱的')+book('b3',258,162,9,1.02,'#E58AA0',{hat:'beret',neck:'bow'},'小美的')+book('b2',124,112,0,1.15,RED,{hat:'bamboo',neck:'scarf'},'我的');},
 moves:[drop('.dn',.2,-120),drop('.up',.2,-120),['.up',1.05,.35,{transform:['none','translateY(61px) scaleY(0)']},E.in],['.dn',1.5,.35,{transform:['none','scaleX(.3)'],opacity:[1,1]},E.in],['.dn',1.85,.1,{opacity:[1,0],transform:['scaleX(.3)','scaleX(.3)']},E.lin],
  pop('.b2',1.8),['.b1',2.3,.45,{transform:['translate(120px,-40px) scale(.5)','none'],opacity:[0,1]},E.back],['.b3',2.45,.45,{transform:['translate(-120px,-20px) scale(.5)','none'],opacity:[0,1]},E.back]]},

{id:'next',t:30,d:4,key:2.9,bg:'#8FB8CC',ink:INK,title:['下一站去哪','看一眼就好'],sub:'到了按一下，晚餐也能請阿琵抽籤',
 art(){return at(4,166,1.38,TD_RAINY)+ground(496,'#4A6E86')
  +k('cd',R(24,26,352,128,W,18)+T(46,58,'下一站',15,'#8A857A')+T(46,92,'太宰府',29)+T(46,130,'12 分鐘後出門',17,RED)+P('M206 126h26m-9-8l9 8-9 8','none','#5B84B1',3.5))
  +k('bt',R(262,60,94,60,MU,16)+T(309,98,'到了',24,INK,'middle'))
  +k('bd',R(236,150,136,38,'#5E8C52',19)+T(304,175,'早到 3 分鐘',18,W,'middle'));},
 moves:[drop('.cd',.3,-80),drop('.bt',.5,-80),press('.bt',2),['.bd',2.35,.4,{transform:['translateY(-24px) scale(.4)','none'],opacity:[0,1]},E.back]]},

{id:'meet',t:34,d:4,key:3.2,bg:'#2A2F4A',ink:W,title:['分頭逛街','約好再集合'],sub:'在 LINE 說一句就好，也能問末班車',
 art(){const who=(i:number,n:string,f:string,t:string,g:string)=>P(`M18 ${116+i*40}h316`,'none','#EAE3D2',2)+C(34,136+i*40,11,f)+T(54,142+i*40,n,17)+k('re r'+i,T(334,142+i*40,t,17,g,'end'));
  return at(-773,176,1.08,NIGHT_BACK)+at(-1421,176,1.08,NIGHT_BACK)+at(-125,176,1.08,NIGHT_BACK)+at(523,176,1.08,NIGHT_BACK)+ground(438,'#3F466E')
  +k('me',R(56,4,322,46,'#8FE07A',20)+P('M346 42l22 20-2-28z','#8FE07A')+T(217,34,'阿琵，17:30 鋼彈前面集合',19,INK,'middle'))
  +k('cd',at(24,74,1,R(0,0,352,240,W,18)+`<circle cx="60" cy="60" r="36" fill="none" stroke="#F1EDE2" stroke-width="8"/>`+T(116,54,'17:30 集合',26)+T(116,82,'鋼彈立像前',17,'#6B655B')+who(0,'小美','#E58AA0','到了','#2F6B33')+who(1,'阿凱','#5B84B1','到了','#2F6B33')+who(2,'我',MU,'會晚 5 分','#A8501A')+at(60,60,1,`<g transform="rotate(-90)"><circle r="36" fill="none" stroke="#C8372F" stroke-width="8" pathLength="1" stroke-dasharray="1" class="ln"/></g>`+T(0,3,'18',25,INK,'middle')+T(0,20,'分鐘後',11,'#6B655B','middle'))))
  +k('p1',at(44,320,.62,pal(AP_CHEER,'#E58AA0')))+k('p2',at(150,320,.62,pal(AP_CHEER,'#5B84B1')))+k('p3',at(262,322,.6,AP_FLYING));},
 moves:[['.me',.25,.4,{transform:['translate(80px,20px) scale(.4)','none'],opacity:[0,1]},E.back],drop('.cd',.8,60),show('.ln',.95,.1),['.ln',1,1.2,{strokeDashoffset:[1,.35]},E.out],pop('.r0',1.5,.3),pop('.r1',1.85,.3),pop('.r2',2.3,.3),
  go('.p1',1.3,.5,'translateX(-300px)','none',E.out),go('.p2',1.65,.5,'translateX(-420px)','none',E.out),go('.p3',2.1,1.1,'translate(420px,-60px)','none',E.out)]},

{id:'snap',t:38,d:8,key:4.4,bg:'#A8D5C5',ink:INK,title:['拍一下','菜單、帳都搞定'],sub:'生食、酒精標給你看，花費也自動平分',
 art(){// 原文翻成中文，再貼上備註（App 會標生食、辣度、酒精、過敏原）
  const row=(i:number,y:number,j:string,z:string,p:string,n:string,f:string)=>(i>1?P(`M20 ${y-31}h324`,'none','#EAE3D2',2):'')+k('ja j'+i,T(20,y,j,22))+k('zh z'+i,T(20,y,z,22,INK))+T(344,y,p,16,'#8A857A','end')+k('nt q'+i,R(190,y-23,82,31,f,15.5)+T(231,y-1.5,n,16,W,'middle'));
  const who=(c:string,x:number,n:string,f:string)=>k('w '+c,R(x,60,112,62,W,14)+C(x+24,91,12,f)+T(x+44,84,n,15,'#6B655B')+T(x+44,107,'¥1,320',17));
  return ground(452,'#86BBA8')
  +k('cm',at(-20,168,1.25,TD_CAMERA))
  +k('mn',at(18,2,1,R(0,0,364,292,W,10)+P('M0 40V10A10 10 0 0 1 10 0h344a10 10 0 0 1 10 10v30z',RED)+T(182,28,'お品書き',19,W,'middle')
   +row(1,76,'刺身盛り合わせ','綜合生魚片','1,580','有生食','#3A80B3')+row(2,124,'辛味噌ラーメン','辣味噌拉麵','1,180','會辣','#D64045')+row(3,172,'梅酒ソーダ','梅酒蘇打','580','含酒精','#8A5A9E')+row(4,220,'エビの天ぷら','炸蝦天婦羅','980','含蝦蟹','#B5651D')
   +k('tip',R(14,240,336,40,'#FBF0CC',8)+C(36,257,8,MU)+R(32.5,264,7,7,'#8A857A',2)+T(54,266,'不吃生的，可以點天婦羅',17))))
+k('fl',R(-1600,-1500,3600,3600,'#FFFFFF'))
  +k('pu',at(-2,132,1.4,TD_PURSE))+k('tt',R(120,4,160,42,INK,21)+T(200,32,'¥3,960 ÷ 3',21,W,'middle'))+who('w1',20,'小美','#E58AA0')+who('w2',144,'阿凱','#5B84B1')+who('w3',268,'我',MU);},
 moves:[drop('.cm',.15,240),['.td-photo',0,.1,{opacity:[0,0]},E.lin],press('.cm',1),['.fl',.98,.45,{opacity:[0,.95,0]},E.lin],['.mn',1.15,.5,{transform:['translate(-120px,120px) scale(.2)','none'],opacity:[0,1]},E.out],
  ['.cm',1.2,.45,{transform:['none','translateY(25px)']},E.io],
  ...[1,2,3,4].flatMap((i,n):Move[]=>[[`.j${i}`,1.8+n*.18,.18,{transform:['none','scaleY(0)']},E.in],[`.z${i}`,1.96+n*.18,.22,{transform:['scaleY(0)','none']},E.out]]),
  ...[1,2,3,4].map((i,n)=>pop('.q'+i,2.8+n*.25,.35)),drop('.tip',3.9,24,.4),
  ['.cm',5.1,.4,{transform:['translateY(25px)','translate(-1200px,25px)']},E.in],['.mn',5.1,.35,{transform:['none','translate(0,260px) scale(.1)'],opacity:[1,0]},E.in],go('.pu',5.3,.5,'translateY(420px)','none',E.back),
  ['.td-coin',6.1,.55,{opacity:[0,1,1,0],transform:['translateY(-50px)','translateY(74px)']},E.in],['.td-c2',6.35,.55,{opacity:[0,1,1,0],transform:['translateY(-50px)','translateY(74px)']},E.in],['.td-lid',6,1,{transform:['none','rotate(-9deg)','rotate(-9deg)','none']},E.io],
  pop('.tt',5.7),...[1,2,3].map((i,n)=>pop('.w'+i,6.5+n*.15))]},

{id:'secret',t:46,d:6,key:5.1,bg:'#3B2C45',ink:W,title:['每天一封密信','今天誰在演戲？'],sub:'臥底、劇本殺、拆彈，旅伴一起玩',
 art(){// 蠟封裂開、信紙抽出來，最後燈打在臥底身上
  const in_=(v:string)=>v.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
  const [fo,fi]=own(envFlap).split('<g class="in">');
  const out=in_(fo),inn=in_(fi).replace(/<\/g>$/,'');
  const seal=waxSeal().replace('<svg ','<svg x="-34" y="-34" width="68" height="68" ');
  const half=(c:string)=>seal.replace(/<g class="whole">.*?(?=<g class="half l">)/s,'').replace(c==='l'?/<g class="half r">.*(?=<\/svg>)/s:/<g class="half l">.*?(?=<g class="half r">)/s,'');
  const defs=(v:string)=>v.match(/<defs>.*?<\/defs>/s)?.[0]||'';
  const X=[4,102,200,298];
  return ground(462,'#5A4469')+at(0,0,1,`<g class="lt">${own('<defs><linearGradient id="lt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7DFA0" stop-opacity="0"/><stop offset="1" stop-color="#F7DFA0" stop-opacity=".5"/></linearGradient></defs><path d="M229 20L183 480h128L265 20z" fill="url(#lt)"/>')}<ellipse cx="247" cy="476" rx="64" ry="11" fill="#F7DFA0" fill-opacity=".45"/></g>`)
  +k('en',at(60,130,1,in_(own(envBack))))
  +`<g class="fl2">${at(60,130,1,k('f2',defs(own(envFlap))+inn))}</g>`
  +k('le',at(74,140,1,R(0,0,252,160,W,6)+T(126,34,'今天的祕密任務',16,RED,'middle')+T(126,68,'讓旅伴說出三次',21,INK,'middle')+T(126,96,'「好好吃」',23,INK,'middle')))
  +k('en',at(60,130,1,in_(own(envPocket))))
  +k('en',at(60,130,1,k('f1',out)))
  +at(200,242,1,k('se',seal)+k('hl',own(half('l')))+k('hr',own(half('r'))))
  +X.map((x,i)=>k('dl d'+i,put(doll(i),x,340,94,138))).join('')+k('spy',put(doll(2,true),X[2],340,94,138))
  +[14,112,308].map((x,i)=>k('qm q'+i,T(x,358,'?',32,'#F2C94C','middle'))).join('')
  +k('tg',R(180,292,134,38,RED,19)+T(247,318,'原來是你！',20,W,'middle'));},
 moves:[drop('.en',.2,-90),drop('.se',.2,-90),['.le',.2,.4,{opacity:[0,1],transform:['none','none']},E.lin],...[0,1,2,3].map((i):Move=>['.d'+i,.4+i*.12,.45,{transform:['translateY(190px)','none']},E.back]),
  press('.se',.95),['.se',1.25,.05,{opacity:[1,0],transform:['none','none']},E.lin],show('.hl',1.25,.05),show('.hr',1.25,.05),['.hl',1.3,.55,{transform:['none','translate(-70px,150px) rotate(-80deg)'],opacity:[1,0]},E.in],['.hr',1.3,.55,{transform:['none','translate(70px,150px) rotate(80deg)'],opacity:[1,0]},E.in],
  ['.f1',1.45,.18,{transform:['none','translateY(-59px) scaleY(0)']},E.in],show('.fl2',1.62,.02),['.f2',1.63,.2,{transform:['translateY(-59px) scaleY(0)','translateY(-118px) scaleY(-1)']},E.out],
  ['.le',1.85,.55,{transform:['none','translateY(-126px)']},E.back],...[0,1,2].map((i)=>pop('.q'+i,2.9+i*.18,.3)),
  show('.lt',4,.12),['.d2',4,.1,{opacity:[1,0]},E.lin],['.spy',4,.4,{transform:['scale(.8,1.1)','none'],opacity:[0,1]},E.back],...[0,1,2].map((i):Move=>['.q'+i,4,.2,{opacity:[1,0]},E.lin]),pop('.tg',4.35)]},

{id:'book',t:52,d:6,key:4.6,bg:'#1F4D43',ink:W,title:['回家以後','變成一本手札'],sub:'照片、車票、印章，每天一頁',
 art(){const b=TD_BOOK,i=b.indexOf('<g transform="rotate(-8 82 194)">'),j=b.indexOf('<g class="td-new">');
  const book=b.slice(0,i),st=b.slice(j).replace('td-new','');
  return ground(486,'#17392F')+k('bk',at(-22,128,1.53,book))
  +k('ph',at(42,352,1.25,R(0,0,58,62,'#FFFFFF',3)+R(5,5,48,40,'#A9D3DD')+P('M5 45V33c12-10 30-10 48-2v14z','#2F6E9E')+C(41,16,6,'#F6CF57')+T(29,57,'金鱗湖',9,INK,'middle'),-7))
  +k('tp',at(62,342,1,R(0,0,44,14,'#F2B8A8',1,'opacity=".9"'),-12))
  +k('tc',at(124,366,1,R(0,0,68,40,'#F6CF57',4)+T(34,17,'博多 → 由布院',8.5,INK,'middle')+T(34,33,'2 號車 5A',9,INK,'middle'),6))
  +k('mp',at(118,418,1,R(0,0,76,54,'#CFE6EE',3)+P('M8 40c14-26 28 4 38-16s16-8 22-14','none',RED,3,'stroke-dasharray="1 6"')+C(8,40,4,RED)+C(68,10,4,RED),-5))
  +k('tx',T(214,374,'泡湯時下雪了',15))
  +k('sm',at(6,166,1.4,st))
  +k('f1',at(40,20,1,P('M0 0l16 6-4 16-15-7z','#F6CF57')))+k('f2',at(330,60,1,P('M0 0l16 6-4 16-15-7z','#F2B8A8')))+k('f3',at(300,-10,1,P('M0 0l14 4-4 14-13-6z',W)));},
 moves:[go('.bk',.1,.6,'translateY(320px)','none',E.back),['.ph',.9,.7,{transform:['translate(-80px,-330px) rotate(-50deg)','none'],opacity:[0,1]},E.out],pop('.tp',1.6,.3),['.tc',1.4,.6,{transform:['translate(60px,-330px) rotate(60deg)','none'],opacity:[0,1]},E.out],['.mp',1.9,.6,{transform:['translate(140px,-360px) rotate(-60deg)','none'],opacity:[0,1]},E.out],show('.tx',2.4,.4),
  ['.sm',2.75,.25,{transform:['translateY(-60px) scale(2.4)','none'],opacity:[0,1]},E.in],['.bk',3,.3,{transform:['none','translateY(7px)','none']},E.out],...[1,2,3].map((i,n):Move=>[`.f${i}`,.6+n*.5,4,{transform:['translateY(-160px) rotate(0)','translate(-60px,420px) rotate(320deg)']},E.lin])]},

{id:'collect',t:58,d:6,key:5.4,bg:'#F6CF57',ink:INK,title:['去過就有貼紙','阿琵也換新裝'],sub:'20 種地點、12 種美食、103 件裝扮',
 art(){// 一頁圖鑑：空格貼滿，水族館那張升成金框；下面的阿琵穿上拿到的裝扮
  const st=(id:string,name:string,lv=1)=>badgeSvg({id,name,date:'2027-01-06',lv}).replace('<svg ','<svg x="-63" y="-67" ');
  const slot=(i:number,id:string,name:string)=>{const x=[78,200,322][i%3],y=i<3?88:226;return at(x,y,.92,k('o o'+i,`<circle r="48" fill="#F3EBD8" stroke="#CFC6B1" stroke-width="3" stroke-dasharray="3 8" stroke-linecap="round"/>`+T(0,13,'?',38,'#CFC6B1','middle'))+k('s s'+i,st(id,name)));};
  const hang=(c:string,x:number,slot:string,id:string,w:number)=>k('hg '+c,P(`M${x} 334v12`,'none','#8A6138',3)+wearThumb(slot,id).replace('<svg ',`<svg x="${x-w/2}" y="346" width="${w}" height="${w}" preserveAspectRatio="xMidYMin meet" `));
  const look=(n:number,on:Outfit)=>k('lk k'+n,`<g>${dollInner(on,true)}</g>`);
  return ground(462,'#E3B53E')+R(10,12,380,296,W,16)+R(10,12,380,296,'none',16,'stroke="#E9DDBF" stroke-width="3"')
  +slot(0,'kind:shrine','太宰府天滿宮')+slot(1,'food:ramen','博多拉麵')+slot(2,'kind:onsen','由布院溫泉')+slot(3,'ach:rail','鐵道迷')+slot(4,'kind:aquarium','海之中道')+slot(5,'city:jp:福岡','福岡')
  +at(200,226,.92,k('up',st('kind:aquarium','海之中道',3)))
  +k('tg',at(200,304,1,R(-62,-17,124,34,RED,17)+T(0,6.5,'第 5 次，金框',16,W,'middle')))
  +R(196,328,1900,9,'#8A6138',4)+hang('h1',242,'hat','sailor',58)+hang('h2',306,'hat','kabuto',62)+hang('h3',366,'hand','lamp',46)+hang('h4',242,'hat','bamboo',58)+hang('h5',306,'hat','sailor',58)+hang('h6',366,'neck','scarf',46)
  +at(34,348,.62,look(0,{hat:'bamboo',neck:'scarf'})+look(1,{hat:'sailor',face:'shade',neck:'scarf',feet:'slip'})+look(2,{hat:'kabuto',neck:'omamori',hand:'lamp',feet:'geta'}));},
 moves:[...[0,1,2,3,4,5].map((i):Move=>[`.s${i}`,.45+i*.3,.35,{transform:['translateY(-40px) scale(1.7) rotate(-14deg)','none'],opacity:[0,1]},E.out]),...[0,1,2,3,4,5].map((i):Move=>[`.o${i}`,.7+i*.3,.12,{opacity:[1,0]},E.lin]),
  go('.k0',.2,.6,'translateY(200px)','none',E.back),['.s4',2.6,.2,{opacity:[1,0]},E.lin],['.up',2.6,.5,{transform:['scale(.7) rotate(-20deg)','none'],opacity:[0,1]},E.back],pop('.tg',2.85,.35),
  ...[1,2,3].map(i=>drop('.h'+i,2+i*.15,-30,.4)),['.h1',3.5,.15,{opacity:[1,0]},E.lin],['.h2',4.5,.15,{opacity:[1,0]},E.lin],['.h3',4.5,.15,{opacity:[1,0]},E.lin],pop('.h4',3.65,.3),pop('.h5',4.65,.3),pop('.h6',4.75,.3),
  ...[1,2].flatMap((n):Move[]=>[[`.k${n-1}`,n+2.5,.12,{opacity:[1,0]},E.lin],[`.k${n}`,n+2.5,.5,{transform:['translateY(-16px) scale(.7,1.08)','translateY(-10px) scale(1.06,.96)','none'],opacity:[0,1,1]},E.out]])]},

{id:'bye',t:64,d:4,key:3.2,bg:'#CFE6EE',ink:INK,title:['換你出發'],button:'開始我的旅程',
 art(){return C(330,120,44,'#F6CF57')+P('M-1600 420C-600 340-300 400 0 360S700 340 2000 410v200H-1600z','#A9C48F')+ground(448,'#EBCB8B')
  +`<g style="--p:-420px;animation:ap-drift 40s linear infinite">${cloud(10,120,1.5)+cloud(430,120,1.5)+cloud(250,190,1)+cloud(670,190,1)}</g>`+k('pl',P('M-1700 60H-70','none',W,5,'stroke-dasharray="2 14"')+plane(-10,56,1))
  +k('p1',at(-26,300,.74,pal(AP_CHEER,'#E58AA0')))+k('p2',at(426,300,.74,`<g transform="scale(-1 1)">${pal(AP_CHEER,'#5B84B1')}</g>`))
  +k('su',at(30,176,.95,suitcase))+k('ap',at(108,214,.9,AP_SITTING));},
 moves:[drop('.su',.2,-260,.6),['.ap',.7,.6,{transform:['translateY(-330px)','none']},E.back],go('.p1',1.2,.5,'translate(-160px,120px)','none',E.back),go('.p2',1.4,.5,'translate(160px,120px)','none',E.back),go('.pl',.6,3.4,'translateX(-900px)','translateX(760px)',E.lin)]},
];
/** 全長（秒） */
export const TOTAL=68;

/** 封面：阿琵在登機門等，大窗外停著飛機 */
export const coverArt=()=>ground(440,'#C98F3C')+R(-1600,436,3600,6,'#A87125')
 // 登機門的大窗，外面停著飛機
 +R(-1600,60,3600,222,'#A9D3DD')+`<g style="--p:-420px;animation:ap-drift 50s linear infinite">${cloud(60,86,1.2)+cloud(290,110,1)+cloud(480,86,1.2)+cloud(710,110,1)}</g>`
 +R(-1600,250,3600,32,'#8FA177')+at(286,226,1.7,plane(0,0,1))
 +[-1180,-920,-660,-400,-140,120,380,640,900].map(x=>R(x,60,9,222,W)).join('')+R(-1600,54,3600,9,W)+R(-1600,280,3600,9,W)
 +at(20,20,1,R(0,0,132,50,INK,8)+C(27,25,15,MU)+T(27,32,'1',19,INK,'middle')+T(50,31,'登機門',18,W))
 +at(190,276,.58,suitcase)+at(30,246,1,AP_LOST);
