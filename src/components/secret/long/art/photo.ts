/** 《少了一個人的合照》：六張郵票拼成一張舊照片（走過的地方才上色），一般版和精美版海報 */
import { dollSvg } from '../../../mascot/doll'
import { longImg } from '../images'
import { CHAPTERS, KAI, allRight, bird, ci, g_, lant, li, nid, pa, perf, re, tx, type AwardText, type LongArt } from './kit'

/** 四個角色，第五個是領隊 */
export const PHOTO_DOLLS = [dollSvg({ hat: 'station', neck: 'scarf' }), dollSvg({ hat: 'beret', neck: 'camera' }), dollSvg({ face: 'round', neck: 'scarf' }), dollSvg({ hat: 'knit' }), dollSvg({ hat: 'bucket' })]
const folk = (i: number, x: number, y: number, s: number, flip = false) => bird(PHOTO_DOLLS[i], x, y, s, flip)
/** 黃色雨衣，n 是背後的號碼 */
const COAT = (x: number, y: number, s: number, n: string, r = 0, o = '') => g_(x,y,s,pa('M-22-92Q0-112 22-92L58-70 74 6 48 14 40-18 46 84H-46L-40-18-48 14-74 6-58-70Z','#F2B91D',`stroke="#B9820E" stroke-width="3" stroke-linejoin="round" ${o}`)+pa('M-22-92Q0-70 22-92 14-112 0-112T-22-92z','#D79A12')+li('M0-80V84','#B9820E',2.500)+(n?ci(0,10,25,'#FFFDF6')+tx(0,23,n,36,'#2E2C29',{b:900}):''),r);
const HOUSE = (x: number, y: number, w: number, h: number, wall: string, roof: string, win = '#F7DFA0') => re(x,y-h,w,h,wall)+pa(`M${x-10} ${y-h}L${x+8} ${y-h-26}H${x+w-8}L${x+w+10} ${y-h}z`,roof)+re(x+w*.14,y-h*.72,w*.26,h*.3,win,'stroke="#4A3A34" stroke-width="2.500"')+re(x+w*.58,y-h*.72,w*.26,h*.3,win,'stroke="#4A3A34" stroke-width="2.500"');
const BUS = (x: number, y: number, s: number, r = 0) => g_(x,y,s,re(-100,-84,200,72,'#C8493A','rx="13"')+pa('M-100-40H100v15q0 13-13 13H-87q-13 0-13-13z','#F7EBCB')+[-88,-46,-4,38].map(X=>re(X,-73,34,29,'#DCEFF2','rx="4"')).join('')+re(78,-73,16,52,'#DCEFF2','rx="4"')+[-60,58].map(X=>ci(X,-10,15,'#2E2C29')+ci(X,-10,6,'#B9B2A4')).join(''),r);
const GULL = (x: number, y: number, s: number) => li(`M${x-16*s} ${y}q8-${11*s} 16 0 8-${11*s} 16 0`,'#FFFDF6',3.500*s);
const FERRY = (x: number, y: number, s: number) => g_(x,y,s,re(-34,-92,30,36,'#D1483F')+re(-34,-84,30,9,'#FFFDF6')+re(-62,-58,112,34,'#FFFDF6')+[-50,-24,2,26].map(X=>ci(X,-41,7,'#3E7C93')).join('')+pa('M-92-26H84L62 12H-72z','#24506B')+re(-86,-22,164,6,'#F2B91D'));
const TOWER = (x: number, y: number, s: number) => g_(x,y,s,pa('M-30 0L-20-196H20L30 0z','#FFFDF6')+pa('M-27-52L-24-98H24L27-52z','#D1483F')+pa('M-22.500-140L-20-184H20L22.500-140z','#D1483F')+re(-30,-206,60,12,'#3A4A58')+re(-16,-240,32,34,'#FFE27A','stroke="#3A4A58" stroke-width="4"')+pa('M-22-240L0-264 22-240z','#D1483F')+re(-8,-30,16,30,'#3A4A58','rx="7"'));
const NOODLE = (x: number, y: number) => re(x,y-104,112,104,'#A9674A')+pa(`M${x-12} ${y-104}L${x+6} ${y-134}H${x+106}L${x+124} ${y-104}z`,'#4F6470')+re(x+12,y-74,88,30,'#D1483F')+[0,1,2].map(i=>re(x+12+i*30,y-74,27,26,'#FFFDF6','opacity=".25"')).join('')+tx(x+56,y-51,'麵',24,'#FFFDF6',{f:KAI})+re(x+12,y-44,38,44,'#5E3A2C')+re(x+58,y-44,42,28,'#F7DFA0');
/** 一整張風景，六章都在同一條路上 */
const LAND = () => {let h=re(-10,0,620,940,'#BFE0E4')+ci(470,128,34,'#FFF3CC')+pa('M-10 250Q90 228 190 250T400 240V420H-10z','#4F9DB0')+li('M20 290h52M120 276h40M40 330h70M170 316h44','#A9D8DC',3.500);
 h+=pa('M250 420L360 214 420 268 500 176 620 330V460H250z','#6FA07C')+pa('M500 176l-34 40 26-6 14 18 20-14 14 8z','#F1F5EC')+pa('M230 420Q330 300 440 350T620 330V470H230z','#88B47F');
 h+=li('M-10 372Q150 356 250 372T420 344 520 300 620 322','#8A7F6C',24)+li('M-10 372Q150 356 250 372T420 344 520 300 620 322','#F3E3B4',2.500,'stroke-dasharray="11 11"');
 h+=pa('M-10 356H150V392H-10z','#9A8A76')+[10,56,102].map(X=>re(X,350,9,40,'#5E5146')).join('')+HOUSE(512,296,64,54,'#E9D9B4','#B9613F')+re(536,262,17,22,'#FFFDF6','stroke="#4A3A34" stroke-width="1.500" transform="rotate(4 544 272)"');
 h+=pa('M-10 470Q140 396 300 440T620 430V700H-10z','#C9B98C')+pa('M300 520Q440 478 620 520V700H300z','#5BA6B4')+li('M330 560h40M430 548h56M530 566h40','#BFE3E4',3.500);
 h+=NOODLE(40,590)+HOUSE(178,590,74,92,'#D9B98A','#4F6470')+HOUSE(262,590,30,70,'#B98A66','#5E4A44')+HOUSE(330,628,66,74,'#FFF3DC','#3E7C93')+HOUSE(408,628,58,104,'#F2C9B0','#B9613F')+HOUSE(482,628,74,82,'#DCE9DA','#4F6470')+HOUSE(568,628,50,66,'#FFF3DC','#B9613F');
 h+=pa('M-10 588Q150 570 300 600T620 622V740H-10z','#A9A08E')+li('M620 640Q440 652 320 632T-10 616','#8A7F6C',22)+li('M620 640Q440 652 320 632T-10 616','#F3E3B4',2.500,'stroke-dasharray="11 11"');
 h+=re(-10,690,620,260,'#3F8FA6')+pa('M-10 676Q100 640 190 690 230 730 226 800 160 850 60 846L-10 850z','#7E9A6C')+pa('M226 800Q160 850 60 846L-10 850V910Q120 906 210 860z','#8A7663')+li('M240 760h60M250 850h44M20 910h80M150 896h50','#A9D8DC',3.500)
  +pa('M290 940Q320 800 460 806T620 780V940z','#F0D9A2')+li('M300 900Q340 816 460 822T620 796','#FFFDF6',5,'opacity=".8"');
 return h};
/** 巴士前面的合照。five：左邊的位子有人了 */
const PHOTO5 = (x: number, y: number, s: number, five: boolean) => g_(x,y,s,BUS(34,-34,1.350)+[[0,0],[66,1],[130,2],[194,3]].map(([X,i])=>folk(i,X-62,0,.5)).join('')+(five?folk(4,-128,0,.5):pa('M-158 4Q-162-68-128-86-94-68-98 4z','none','stroke="#FFFDF6" stroke-width="3" stroke-dasharray="6 6"')));
/* 每一章在郵票裡加的天色，和跑出框外的東西 */
const MOOD: (() => [string, string])[] = [
 ()=>['',FERRY(96,330,.86)+GULL(40,210,1)+pa('M120 226q4-20 26-18 10-18 32-8 20-2 20 26z','#FFFDF6','opacity=".9"')+GULL(210,250,.8)+GULL(250,176,1.200)+GULL(276,206,.8)+COAT(238,346,.36,'1',6)],
 ()=>['',BUS(424,366,.62,-7)+[[372,322,9],[358,304,12],[372,280,15]].map(([x,y,r])=>ci(x,y,r,'#FFFDF6','opacity=".85"')).join('')],
 ()=>[re(0,370,310,270,'#27466E','opacity=".42"')+[...Array(34)].map((_,i)=>li(`M${(i*53)%300} ${382+(i*37)%216}l-7 24`,'#DCEBF5',2.200,'opacity=".75"')).join(''),lant(40,470,1)+lant(158,470,1)+COAT(232,548,.44,'3',-4)+g_(268,634,1,pa('M-46-34Q-40-84 0-86 40-84 46-34 30-44 16-34 0-46-16-34-30-44-46-34z','#2B2A33')+li('M0-86V0q0 9-9 7','#2B2A33',4),16)],
 ()=>['',li('M318 508Q460 560 600 484','#5E5146',2.500)+([[356,520,-4,'#5BA6B4'],[404,532,2,'#C9B98C'],[456,537,-3,'#88B47F'],[510,528,4,'#F2C9B0'],[560,510,-5,'#7E8FB4']] as [number, number, number, string][]).map(([x,y,r,c],i)=>g_(x,y,1,re(-19,0,38,46,'#FFFDF6','stroke="#8A7F6C" stroke-width="1"')+re(-15,4,30,30,c)+(i===2?ci(0,20,6,'#F2B91D')+li('M-10 8l-4 10M2 7l-4 9M12 9l-4 10','#FFFDF6',1.800):pa('M-15 34L-4 18 4 26 9 20 15 34z','#4A6A74'))+re(-3,-6,6,13,'#D1483F'),r)).join('')+GULL(520,456,1)],
 ()=>[re(0,620,310,310,'#0E1F4A','opacity=".74"')+[[50,664],[210,672],[240,712],[60,720],[180,650]].map(([x,y])=>ci(x,y,2.200,'#fff')).join(''),pa('M136 652L-10 596V690zM136 652L330 604V712z','#FFE27A','opacity=".42"')+TOWER(136,838,.76)],
 ()=>[re(300,660,320,280,'#F6A05A','opacity=".3"')+ci(520,726,30,'#FFE9A8')+li('M440 748h170','#FFE9A8',5,'opacity=".7"'),''] ];
const NAME = ['港口','山路','老街','海邊小鎮','燈塔','早上'];
function sheet(d: AwardText): string {
 const id=nid('p'),N=CHAPTERS,W=250,H=216,P=[[30,150],[320,184],[30,402],[320,436],[30,654],[320,688]],L=LAND(),five=d.got[5]===2,six=PHOTO5(446,868,.68,five);let over='';
 const all=MOOD.map(f=>f()[1]||six).join('');
 let h=`<defs><filter id="${id}f" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".16 .3 .1 0 .36 .15 .29 .1 0 .33 .13 .26 .09 0 .27 0 0 0 1 0"/></filter></defs>`+`<g filter="url(#${id}f)">${L}${all}</g>`+re(0,0,600,122,'#FFFDF6')+pa('M0 122l24 9 30-10 38 8 44-9 36 10 52-8 40 8 46-9 38 9 50-9 42 10 48-9 36 8 40-8 36 8V100H0z','#FFFDF6');
 P.forEach(([x,y],i)=>{const v=d.got[i];if(!v){h+=`<rect x="${x+4}" y="${y+4}" width="${W-8}" height="${H-8}" fill="#FFFDF6" fill-opacity=".22" stroke="#FFFDF6" stroke-width="3" stroke-dasharray="8 8"/>`+tx(x+W/2,y+H/2+8,`第${N[i]}章`,26,'#5E4F3C',{f:KAI});return}
  h+=`<clipPath id="${id}${i}"><rect x="${x+9}" y="${y+9}" width="${W-18}" height="${H-40}"/></clipPath>`+perf(x+5,y+5,W-10,H-10)+`<g clip-path="url(#${id}${i})">${L}${MOOD[i]()[0]}</g>`;const t=NAME[i];
  const lab=i%2?tx(x+W-24-18*t.length,y+H-12,`第${N[i]}章`,14,'#7A6A58',{a:'end',b:500})+tx(x+W-15,y+H-11,t,18,'#2E2C29',{a:'end',b:900}):tx(x+15,y+H-12,`第${N[i]}章`,14,'#7A6A58',{a:'start',b:500})+tx(x+66,y+H-11,t,18,'#2E2C29',{a:'start',b:900});
  over+=(MOOD[i]()[1]||six)+lab;if(v===2)over+=allRight(x+W-20,y+20)});
 h+=over+tx(32,62,'少了一個人的合照',44,'#2E2C29',{a:'start',f:KAI,w:420})+tx(34,96,`${d.names}　${d.city}　${d.date}`,17,'#7A6A58',{a:'start',b:500,w:530});
 return`<svg viewBox="0 0 600 940" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="一張舊照片上的六張郵票，收集到 ${d.got.filter(Boolean).length} 張">${h}</svg>`}
/* 一般版：五個掛鉤，四件雨衣 */
function plain(d: AwardText): string {
 const X=[137,331,525,719,913];
 return`<svg viewBox="0 0 1050 1485" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="一般版海報：少了一個人的合照">${re(0,0,1050,1485,'#1F6F7A')}${[...Array(12)].map((_,i)=>re(i*96,0,3,1130,'#185A64')).join('')}${re(0,392,1050,54,'#F3E3C2')}${re(0,446,1050,10,'#14484F')}
 ${X.map((x,i)=>li(`M${x} 408v34q0 18 17 18`,'#2E2C29',12)+(i?COAT(x+(i%2?2:-2),640,1.420,String(i+1),i%2?-2:2):pa('M101 513Q137 480 173 513L232 549 258 674 216 687 202 634 212 802H62L72 634 58 687 16 674 42 549Z','none','stroke="#F3E3C2" stroke-width="6" stroke-dasharray="16 15" stroke-linejoin="round"')+tx(137,702,'1',59,'#F3E3C2',{b:900}))).join('')}
 ${re(0,1080,1050,405,'#F7EBD2')}${re(0,1080,1050,12,'#D9C49A')}${X.slice(1).map((x,i)=>`<ellipse cx="${x}" cy="1112" rx="${76-i*7}" ry="13" fill="#8FC3C6"/>`+[0,1].map(k=>pa(`M${x-14+k*26} ${860+i*30+k*70}q-9 18 0 24 9-6 0-24z`,'#BFE3E4')).join('')).join('')}
 ${[[331,1,0],[525,0,0],[719,2,1],[913,3,1]].map(([x,i,f])=>folk(i,x,1116,1,!!f)).join('')}${tx(525,140,'五個人出發，回來的只有四個',42,'#F3E3C2',{sp:10,b:700})}${tx(525,1294,'少了一個人的合照',116,'#1F5963',{f:KAI,w:980})}${tx(525,1366,`主演　${d.names}`,32,'#2E2C29',{w:940,b:900})}${tx(525,1414,`${d.city}　${d.date}`,24,'#7A6A58',{w:900,b:500})}</svg>`}
/** 精美版：最後合照那一幕的手繪圖 */
const fancy = (d: AwardText) => `<svg viewBox="0 0 1050 1485" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="精美版手繪海報：少了一個人的合照"><image href="${longImg('p2_b')}" width="1050" height="1485"/>${tx(525,52,'左邊的位子，一直空著',32,'#FFF6DA',{sp:9,w:900})}${tx(525,86,`${d.city}　${d.date}`,20,'#D6E4EE',{w:900,b:500})}${tx(525,1462,`主演　${d.names}`,31,'#FFF6DA',{w:940,b:900})}</svg>`;
export const photoArt: LongArt = { sheet, plain, fancy }
