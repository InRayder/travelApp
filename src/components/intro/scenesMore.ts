/** 加長版開場影片多的 9 幕：出發前、旅途中、旅程結束後。分享用的影片也會用到（scripts/share-films）。 */
import { AP_CHEER, AP_FLYING } from '../mascot/apei'
import { doll, egg, own, BOMB } from '../secret/art'
import { C, E, INK, MU, NAVY, P, R, RED, T, W, at, cloud, drop, go, ground, heart, k, pal, plane, pop, press, put, show, suitcase, tick, type Move, type SceneDraft } from './kit'

const GREY='#6B655B',PINK='#E58AA0',BLUE='#5B84B1'
/** 插圖裡的小圖示本來是獨立的 svg，放進來時改成固定大小 */
const icon=(svg:string,x:number,y:number,s:number)=>own(svg).replace(/^<svg /,`<svg x="${x}" y="${y}" width="${s}" height="${s}" `)
const drops=(n:number)=>Array.from({length:n},(_,i)=>k('dr r'+i,P(`M${(i*67)%430-10} ${(i*41)%70-60}l-7 24`,'none','#EAF4FA',4))).join('')
/** 山、海、城裡的小照片 */
export const photo=(i:number,w=64,h=50)=>{const sky=['#A9D3DD','#F2B8A8',NAVY,'#F6CF57','#CFE6EE','#BFD8AE'][i%6]
 return `<svg width="${w}" height="${h}" viewBox="0 0 64 50" preserveAspectRatio="xMidYMid slice">${R(0,0,64,50,sky)}${[P('M0 50V34l16-16 12 12 10-10 26 24v6z','#8FA177')+C(50,12,6,'#F6CF57'),P('M0 50V38h64v12z','#2F6E9E')+C(32,30,12,RED)+P('M0 38h64v12H0z','#2F6E9E'),R(10,26,44,20,'#7B4A3A',2)+P('M6 26h52l-6-12H12z',RED)+C(20,34,4,'#F6CF57')+C(44,34,4,'#F6CF57'),P('M14 24h36c0 14-8 20-18 20s-18-6-18-20z',W)+P('M12 24h40','none',RED,4)+P('M24 20c0-6 4-6 4-12M36 20c0-6 4-6 4-12','none',W,3),P('M12 46V24M52 46V24M6 20h52M12 30h40','none',RED,5),P('M0 50c10-20 22-20 32-8 10-16 24-12 32-4v12z','#5E8C52')+P('M30 44c-2-10 6-14 2-24','none',W,3)][i%6]}</svg>`}

export const MORE: SceneDraft[] = [
{id:'ready',d:4,key:3.4,bg:'#CFE6EE',ink:INK,title:['出發前該做的','時間到就提醒'],sub:'入境日本要填的，也幫你整理好',
 art(){const row=(i:number,d:string,t:string)=>k('rw w'+i,R(14,20+i*72,232,60,W,14)+C(44,50+i*72,14,'#EAE3D2')+T(70,44+i*72,d,15,GREY)+T(70,68+i*72,t,21))+k('tk t'+i,tick(44,50+i*72,1.15));
  const f=(y:number,a:string,b:string,c:string)=>T(14,y,a,12,GREY)+T(14,y+20,b,17)+R(92,y-2,38,24,'#F3EBD8',12)+k('cp '+c,R(92,y-2,38,24,MU,12))+T(111,y+15,'複製',12,INK,'middle');
  return ground(456,'#A9C48F')+row(0,'60 天前','護照、訂房')+row(1,'14 天前','網卡、換錢')+row(2,'1 天前','線上報到')
  +k('vj',at(262,36,1,R(0,0,142,196,W,12)+R(0,0,142,38,NAVY,12)+R(0,26,142,12,NAVY)+T(71,25,'入境日本',16,W,'middle')+f(62,'航班','CI 110','p1')+f(108,'抵達','1/4','p2')+f(154,'住宿','博多','p3')))
  +k('su',at(6,246,.72,suitcase))+k('ap',at(196,276,.92,AP_CHEER));},
 moves:[...[0,1,2].map((i):Move=>['.w'+i,.25+i*.2,.4,{transform:['translateX(-320px)','none']},E.out]),...[0,1,2].map(i=>pop('.t'+i,1+i*.3,.3)),go('.su',.2,.5,'translateY(260px)','none',E.back),go('.ap',.4,.5,'translateY(260px)','none',E.back),
  drop('.vj',1.6,-120),...[1,2,3].map(i=>show('.p'+i,2.3+i*.25,.12))]},

{id:'rain',d:4,key:3.4,bg:'#8FA9BC',ink:INK,title:['明天會下雨','跟室內的對調'],sub:'哪一站會淋到，出門前就知道',
 art(){const card=(c:string,y:number,n:string,w:string,f:string,pic:string)=>k('cd '+c,at(40,y,1,R(0,0,320,92,W,16)+at(12,12,1.36,pic)+T(112,68,n,24)+R(246,32,62,30,f,15)+T(277,53,w,16,W,'middle')));
  return at(-20,-16,1,cloud(30,10,2.6)+cloud(224,0,2.6))+ground(462,'#5F7F94')+drops(16)
  +card('a',96,'大濠公園','戶外','#5E8C52',photo(5))+card('b',208,'水族館','室內','#8A5A9E',`<svg width="64" height="50" viewBox="0 0 64 50">${R(0,0,64,50,'#2F6E9E')+P('M14 26c8-12 24-12 32 0-8 12-24 12-32 0z','#F6CF57')+P('M44 26l12-8v16z','#F6CF57')+C(22,24,2.4,INK)+C(52,10,3,'#A9D3DD')+C(10,12,2,'#A9D3DD')}</svg>`)
  +T(152,132,'明天',16,GREY)+T(152,244,'後天',16,GREY)
  +k('rn',at(298,84,1,R(0,0,86,34,NAVY,17)+T(43,24,'雨 90%',17,W,'middle')))
  +k('ok',at(226,330,1,R(-74,-20,148,40,MU,20)+T(0,8,'對調好了',20,INK,'middle')))+k('ap',at(20,316,.82,AP_CHEER));},
 moves:[...Array.from({length:16},(_,i):Move=>['.r'+i,(i%5)*.12,3.8,{transform:['none',`translate(-150px,${620+(i%4)*120}px)`]},E.lin]),drop('.a',.25,-90),drop('.b',.4,-90),pop('.rn',.95,.35),
  ['.rn',1.9,.2,{opacity:[1,0]},E.lin],['.a',2,.6,{transform:['none','translate(24px,56px) rotate(3deg)','translateY(112px)']},E.io],['.b',2,.6,{transform:['none','translate(-24px,-56px) rotate(-3deg)','translateY(-112px)']},E.io],pop('.ok',2.75),go('.ap',.3,.5,'translateY(240px)','none',E.back)]},

{id:'park',d:4,key:3.3,bg:'#F2C9A0',ink:INK,title:['行李放哪一格','記一下就好'],sub:'車停哪也能記，阿琵帶你走回去',
 art(){const X=[0,1,2,3],Y=[0,1,2],box=(x:number,y:number)=>R(56+x*74,30+y*84,68,78,'#F7F0E0',5)+R(62+x*74,36+y*84,56,10,'#CFC6B1',3)+C(112+x*74,84+y*84,4,'#8A857A');
  return ground(440,'#D9A673')+R(44,16,312,272,BLUE,10)+R(44,288,312,152,'#4A6E96')+X.flatMap(x=>Y.map(y=>box(x,y))).join('')
  +at(204,114,1,R(0,0,68,78,'#3A3632',5)+at(8,24,.17,suitcase))+k('dr',`<g class="lid">${R(204,114,68,78,RED,5)+R(210,120,56,10,'#F2B8A8',3)+C(260,168,4,W)+T(238,160,'27',26,W,'middle')}</g>`)
  +P('M62 470C140 420 250 470 240 330','none',W,7,'pathLength="1" stroke-dasharray="1" class="ln"')
  +k('no',at(108,300,1,R(0,0,262,92,W,16)+R(14,16,60,60,RED,12)+T(44,54,'27',26,W,'middle')+T(90,40,'博多站 置物櫃',20)+T(90,68,'密碼 4821，12/8 號出口旁',13,GREY)))
  +k('ap',at(-24,350,.72,AP_FLYING));},
 moves:[go('.ap',.2,.6,'translate(-240px,40px)','none',E.out),['.lid',.9,.5,{transform:['scaleX(1)','scaleX(.12)']},E.io],['.lid',1.5,.35,{transform:['scaleX(.12)','scaleX(1)']},E.back],['.no',1.9,.45,{transform:['translateY(90px) scale(.7)','none'],opacity:[0,1]},E.back],['.ln',2.4,.9,{strokeDashoffset:[1,0]},E.io]]},

{id:'talk',d:4,key:3.5,bg:'#CBB9DB',ink:INK,title:['不會講日文','拿給他看就好'],sub:'計程車、過敏、點餐，也能唸出來',
 art(){return ground(452,'#A993BE')
  +k('tx',at(18,10,1,R(0,0,300,150,W,18)+R(0,0,300,40,NAVY,18)+R(0,24,300,16,NAVY)+T(18,28,'給司機看',17,W)+T(18,82,'ここまでお願いします',25)+T(18,122,'ホテル博多',30,RED)+T(282,122,'請載我到這裡',13,GREY,'end')))
  +k('al',at(82,176,1,R(0,0,300,142,W,18)+R(0,0,300,40,RED,18)+R(0,24,300,16,RED)+T(18,28,'給店員看',17,W)+T(18,76,'えび、入っていますか？',24)+R(18,92,126,38,'#F3EBD8',19)+T(81,118,'有蝦',18,INK,'middle')+k('no',R(156,92,126,38,'#5E8C52',19))+T(219,118,'沒有',18,INK,'middle')+k('nw',T(219,118,'沒有',18,W,'middle'))))
  +k('sp',at(330,70,1,C(0,0,26,MU)+P('M-12-5v10h7l9 8v-26l-9 8z',INK)+P('M9-7q7 7 0 14','none',INK,3.5)))+k('ap',at(6,312,.84,AP_CHEER))+k('a2',at(412,312,.84,`<g transform="scale(-1 1)">${pal(AP_CHEER,BLUE)}</g>`));},
 moves:[['.tx',.25,.5,{transform:['translateX(-380px) rotate(-8deg)','none']},E.out],pop('.sp',.9,.35),press('.sp',1.35),['.al',1.5,.5,{transform:['translateX(400px) rotate(8deg)','none']},E.out],show('.no',2.5,.12),show('.nw',2.5,.12),press('.no',2.5),go('.ap',.3,.5,'translateY(240px)','none',E.back),go('.a2',.5,.5,'translateY(240px)','none',E.back)]},

{id:'tax',d:4,key:3.5,bg:'#BFD8AE',ink:INK,title:['日本退稅新制','回國日帶你辦'],sub:'2026 年 11 月起，先付稅、離境再退',
 art(){const st=(i:number,t:string,s:string)=>k('st s'+i,at(126,16+i*82,1,R(0,0,258,70,W,14)+C(34,35,19,MU)+T(34,43,String(i+1),22,INK,'middle')+T(66,32,t,20)+T(66,55,s,14,GREY)))+k('ck c'+i,tick(360,50+i*82,1.05));
  const bill=(x:number,y:number,r:number,p:string,c:string)=>at(x,y,1,k('bl '+c,P('M0 0h84v118l-10-8-11 8-11-8-10 8-11-8-10 8-11-8-10 8z',W)+T(42,24,'免稅',14,RED,'middle')+P('M12 38h60M12 50h60M12 62h36','none','#D8D2C4',3)+T(74,90,p,17,INK,'end')),r);
  return ground(440,'#8FA177')+bill(18,20,-7,'¥8,800','b1')+bill(26,104,5,'¥6,600','b2')+bill(14,190,-4,'¥12,100','b3')
  +st(0,'收據先收在一起','記帳時勾一下')+st(1,'託運行李前先辦','機場的退稅機台')+st(2,'回國後追蹤退款','入帳了沒一看就知道')
  +k('pl',at(300,300,1,plane(0,0,1.25)))+k('su',at(200,350,.46,suitcase))+k('ap',at(44,306,.94,AP_CHEER));},
 moves:[...[1,2,3].map((i):Move=>['.b'+i,.2+i*.14,.4,{transform:['translateY(-260px) rotate(30deg)','none'],opacity:[0,1]},E.out]),...[0,1,2].map((i):Move=>['.s'+i,.8+i*.35,.4,{transform:['translateX(340px)','none']},E.out]),...[0,1,2].map(i=>pop('.c'+i,2+i*.35,.3)),
  go('.ap',.3,.5,'translateY(260px)','none',E.back),go('.su',.6,.5,'translateY(200px)','none',E.back),go('.pl',.2,3.8,'translate(-700px,60px)','translate(420px,-90px)',E.lin)]},

{id:'story',d:6,key:5.2,bg:'#26304F',ink:W,title:['整趟旅行','玩同一個故事'],sub:'四個人、六章，結局才知道真相',
 art(){// 六章一章一張郵票，集滿了換一張電影海報。海報只畫一開始就知道的事，不能爆雷
  const mark=[P('M-16 10h32M-10 10v-16h20V10M-14-6h28L0-16z','none',W,3),P('M-14 8l8-14 7 9 5-6 9 11z',W),C(0,-3,9,W)+P('M0 6v10','none',W,3),P('M-15-7h30v18h-30zM-15-7L0 4 15-7','none',W,3),P('M-10 12V-8c0-10 20-10 20 0v20z','none',W,3)+C(4,3,2.4,W),P('M0-14l4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1z',W)];
  const st=(i:number)=>{const x=[74,200,326][i%3],y=i<3?66:180;return at(x,y,1,R(-46,-42,92,84,'none',5,'stroke="#4B567D" stroke-width="3" stroke-dasharray="4 7"')+T(0,8,String(i+1),24,'#4B567D','middle')+k('sm m'+i,R(-46,-42,92,84,W,3,'stroke="#FFFDF6" stroke-width="7" stroke-dasharray="1 9" stroke-linecap="round"')+R(-38,-34,76,68,[RED,'#2F6E9E','#5E8C52','#B5651D','#8A5A9E',MU][i],2)+at(0,-4,1,mark[i])+T(0,28,`第 ${i+1} 章`,11,W,'middle')));};
  return ground(464,'#1B2340')+[0,1,2,3,4,5].map(st).join('')
  +k('ps',at(116,14,1,R(-7,-7,182,262,W,4)+R(0,0,168,248,'#E8C98A',2)+R(0,0,168,150,'#33486E')+C(130,34,14,'#F6CF57')+P('M0 150v-34l40-26 34 24 30-18 64 40v14z','#22304F')
   +R(22,64,124,88,W,3)+R(29,71,110,66,'#A9C48F')+[46,68,90].map((x,i)=>C(x,96,8,['#7B4A3A',INK,'#8A5A2E'][i])+P(`M${x-11} 137v-18c0-16 22-16 22 0v18z`,[RED,'#2F6E9E','#5E8C52'][i])).join('')+`<path d="M101 137v-18c0-16 22-16 22 0v18M112 88a8 8 0 1 1 0 16 8 8 0 0 1 0-16" fill="none" stroke="#FFFDF6" stroke-width="2.500" stroke-dasharray="4 4"/>`
   +T(84,184,'少了一個人',23,INK,'middle')+T(84,210,'的合照',23,INK,'middle')+T(84,234,'全體旅伴 領銜主演',12,'#7A5B14','middle')))
  +[0,1,2,3].map(i=>k('dl d'+i,put(doll(i),6+i*98,330,94,138))).join('');},
 moves:[...[0,1,2,3].map((i):Move=>['.d'+i,.25+i*.12,.45,{transform:['translateY(200px)','none']},E.back]),...[0,1,2,3,4,5].map((i):Move=>['.m'+i,.9+i*.38,.28,{transform:['translateY(-50px) scale(2) rotate(-12deg)','none'],opacity:[0,1]},E.in]),
  ...[0,1,2,3,4,5].map((i):Move=>['.m'+i,3.45+i*.03,.4,{transform:['none',`translate(${[126,0,-126][i%3]}px,${i<3?64:-50}px) scale(.1)`],opacity:[1,0]},E.in]),['.ps',3.85,.55,{transform:['scale(.2) rotate(-25deg)','none'],opacity:[0,1]},E.back]]},

{id:'games',d:4,key:3.4,bg:'#F6CF57',ink:INK,title:['等車、等上菜','也有得玩'],sub:'九個小遊戲，一支手機就夠',
 art(){const N=['估價王','默契考驗','傳炸彈','讀秒高手','快手','比手畫腳','街頭尋寶','誰不一樣','記憶行李'];
  const I=[T(0,15,'¥',44,RED,'middle'),heart(-9,2,1.5)+heart(12,8,1.1),icon(BOMB,-25,-26,52),C(0,0,22,W)+C(0,0,22,'none')+P('M0-14V0l9 7','none',INK,5)+`<circle r="22" fill="none" stroke="${INK}" stroke-width="4"/>`,P('M4-26l-20 30h14l-4 22 22-32H1z',MU),C(0,-14,9,INK)+P('M0-4v16M-20-10L0 0l20-12M-10 26L0 12l12 14','none',INK,6),P('M0 24C-24-2-16-24 0-24S24-2 0 24z',RED)+C(0,-6,8,W),T(0,13,'？',36,'#8A5A9E','middle'),at(-36,-50,.2,suitcase)];
  return ground(462,'#E3B53E')+N.map((n,i)=>at(74+(i%3)*126,58+Math.floor(i/3)*112,1,k('bx b'+i,R(-56,-50,112,100,W,16)+at(0,-12,1,I[i])+T(0,40,n,17,INK,'middle')))).join('')
  +k('hi',at(74+126,58,1,R(-59,-53,118,106,'none',18,`stroke="${RED}" stroke-width="7"`)))
  +k('eg',icon(egg(),152,366,104))+k('p1',at(14,352,.62,AP_CHEER))+k('p2',at(386,352,.62,`<g transform="scale(-1 1)">${pal(AP_CHEER,PINK)}</g>`));},
 moves:[...Array.from({length:9},(_,i)=>pop('.b'+i,.25+i*.09,.35)),show('.hi',1.5,.05),['.hi',1.6,1.5,{transform:['translate(0,0)','translate(126px,0)','translate(126px,112px)','translate(-126px,112px)','translate(-126px,224px)','translate(0,224px)','translate(126px,224px)','translate(-126px,0)','translate(0,112px)'],easing:'steps(1,end)'},E.lin],press('.b4',3.1),
  go('.p1',.5,.5,'translateY(220px)','none',E.back),go('.p2',.65,.5,'translateY(220px)','none',E.back),drop('.eg',.8,-160)]},

{id:'recap',d:6,key:5.3,bg:'#5B84B1',ink:W,title:['這趟走了多少','全都算好了'],sub:'地圖、花費、最愛的店，還能做成短影片',
 art(){const num=(i:number,n:string,u:string)=>k('nm n'+i,at(12+i*128,6,1,R(0,0,120,82,W,14)+T(60,44,n,36,INK,'middle')+T(60,69,u,15,GREY,'middle')));
  const pts:[number,number][]=[[44,150],[104,96],[176,120],[226,58],[300,86],[336,150]];
  const col=['#D64045','#E6B422','#5E8C52','#2F6E9E','#8A5A9E'];
  return ground(470,'#41678F')+num(0,'6','天')+num(1,'24','個地方')+num(2,'412','公里')
  +k('mp',at(12,100,1,R(0,0,376,200,'#CFE6EE',16)+P('M16 170c10-60 60-50 70-90s60-60 110-50 60-20 110 0 60 60 44 110-60 50-130 40-110 24-204-10z','#BFD8AE')+T(18,30,'足跡地圖',16,GREY)
   +pts.slice(1).map((p,i)=>P(`M${pts[i].join(' ')}L${p.join(' ')}`,'none',col[i],7,`pathLength="1" stroke-dasharray="1" class="l${i}"`)).join('')+pts.map((p,i)=>k('pt p'+i,C(p[0],p[1],11,W)+C(p[0],p[1],6,RED))).join('')))
  +[0,1].map(i=>at(22+i*122,322+i*8,1,k('ph f'+i,R(0,0,112,116,'#FFFFFF',4)+at(8,8,1.5,photo([3,4][i]))+T(56,105,['巷口拉麵','太宰府'][i],14,INK,'middle')),[-5,4][i])).join('')
  +k('hh',at(140,324,1,C(0,0,22,RED)+heart(0,1,1.4).replace(RED,W)))+k('ap',at(258,328,.72,AP_CHEER));},
 moves:[...[0,1,2].map(i=>pop('.n'+i,.3+i*.25)),drop('.mp',1,80),...[0,1,2,3,4,5].map(i=>pop('.p'+i,1.5+i*.35,.3)),...[0,1,2,3,4].map((i):Move=>['.l'+i,1.6+i*.35,.33,{strokeDashoffset:[1,0]},E.lin]),
  ...[0,1].map((i):Move=>['.f'+i,3.5+i*.25,.45,{transform:['translateY(240px) rotate(20deg)','none']},E.out]),pop('.hh',4.5),go('.ap',3.9,.5,'translateY(200px)','none',E.back)]},

{id:'year',d:6,key:5.2,bg:'#F2B8A8',ink:INK,title:['一整年的旅行','變成年度回顧'],sub:'最多 10 張圖卡，直接傳給朋友',
 art(){const M=Array.from({length:12},(_,i)=>at(20+(i%4)*36,86+Math.floor(i/4)*36,1,R(0,0,30,30,[0,3,9].includes(i)?RED:'#F3EBD8',6)+T(15,21,String(i+1),14,[0,3,9].includes(i)?W:'#8A857A','middle'))).join('');
  const cd=(c:string,x:number,y:number,r:number,f:string,i:string)=>at(x,y,1,k('cd '+c,R(0,0,180,246,f,14)+i),r);
  const bar=(y:number,n:string,w:number,f:string)=>T(20,y,n,15)+R(20,y+8,140,12,'#EFE6CF',6)+k('ba',R(20,y+8,w,12,f,6));
  return ground(462,'#D98F7C')
  +cd('c1',16,52,-9,W,T(20,38,'每個月都在哪',18)+T(20,64,'出門 3 次，共 14 天',13,GREY)+M+T(20,222,'1 月 福岡、4 月 首爾、10 月 東京',9.6,GREY))
  +cd('c2',206,44,8,W,T(20,38,'最愛和常去',18)+bar(74,'由布院',132,RED)+bar(118,'太宰府',104,MU)+bar(162,'北村韓屋村',78,BLUE)+T(20,222,'下一趟：還有 86 天',13,GREY))
  +cd('c3',110,96,0,NAVY,C(148,84,13,'#F6CF57')+T(20,62,'2026',46,W)+T(20,92,'我的旅行',22,W)+[[0,20,112],[3,94,112],[4,20,172],[1,94,172]].map(([p,x,y])=>at(x,y,1.05,photo(p))).join(''))
  +k('sn',at(200,372,1,R(-92,-22,184,44,RED,22)+P('M-66-2l26-11-9 26-5-10z',W)+T(12,7,'傳給朋友',20,W,'middle')))
  +[0,1,2,3,4].map(i=>k('cf f'+i,R([50,120,220,300,360][i],-40,12,18,[MU,RED,W,'#5E8C52',BLUE][i],2))).join('')
  +k('p1',at(-16,360,.58,pal(AP_CHEER,BLUE)))+k('p2',at(416,360,.58,`<g transform="scale(-1 1)">${AP_CHEER}</g>`));},
 moves:[['.c3',.3,.55,{transform:['translateY(420px) rotate(10deg)','none']},E.out],['.c1',1.3,.55,{transform:['translate(94px,44px) scale(.8)','none'],opacity:[0,1]},E.back],['.c2',1.6,.55,{transform:['translate(-96px,52px) scale(.8)','none'],opacity:[0,1]},E.back],
  ['.ba',2.3,.7,{transform:['scaleX(0)','none'],transformOrigin:['0 50%','0 50%']},E.out],pop('.sn',3.4),press('.sn',4.3),...[0,1,2,3,4].map((i):Move=>['.f'+i,2.6+i*.3,2.6,{transform:['none',`translate(${[30,-20,40,-30,10][i]}px,560px) rotate(${400+i*90}deg)`]},E.lin]),go('.p1',.9,.5,'translateY(220px)','none',E.back),go('.p2',1.1,.5,'translateY(220px)','none',E.back)]},
]
