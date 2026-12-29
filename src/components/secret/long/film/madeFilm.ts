/** 請 Claude 寫的長篇、《下雨才賣的餅》的影片：用選到的場景、造型和字幕，自動剪出開場、每章和結尾 */
import type { LongPlay } from '../../../../../shared/longBook'
import type { MoodName } from '../../../../../shared/scriptBook'
import { madeLook } from '../../../../utils/secretAward'
import { SCENE } from '../art/made'
import { artOf, ease, fr, ready, rnd, type LongFilm, type Reel, type Shot } from './engine'
import type { Note } from './music'

/** 有招牌場景的，開場和結尾都回到那裡 */
function cut(b: LongPlay, scenes: string[]): Record<string, Reel> {
  const key = b.key ? `s_${b.key}` : '', first = key || scenes[0], last = key || scenes[5], at = (i: number) => key || scenes[i]
  const all = [0, 1, 2, 3], f = b.film || { open: [], win: [], lose: [] }
  const shot = (im: string, d: number, a: Shot['a'], z: Shot['b'], c: Shot['c'], who: number[], x: string[] = []): Shot => ({ im, d, a, b: z, c, who, x })
  const say = (l: [number, string | undefined][]) => l.filter((x): x is [number, string] => !!x[1])
  const reels: Record<string, Reel> = {
    open: { song: 'own', s: [
      shot(first, 9.5, [1.02, 525, 640], [1.28, 525, 700], say([[.8, f.open[0]], [4.8, f.open[1]]]), []),
      shot(scenes[2], 8, [1.35, 525, 900], [1.04, 525, 860], say([[.8, f.open[2]]]), all),
      shot(scenes[4], 9, [1.04, 525, 760], [1.3, 525, 960], say([[.8, f.open[3]], [4.6, f.open[4]]]), [1, 2]),
      shot(last, 8.5, [1.3, 525, 700], [1.02, 525, 800], [], [], ['dim', 'title'])] },
    win: { song: 'own', s: [
      shot(last, 9, [1.04, 525, 800], [1.35, 525, 1000], say([[1, f.win[0]]]), all),
      shot(at(3), 8, [1.3, 525, 900], [1.04, 525, 850], say([[.8, f.win[1]]]), [0, 2]),
      shot(at(1), 8, [1.04, 525, 800], [1.3, 525, 980], say([[.8, f.win[2]]]), [1, 3]),
      shot(last, 10, [1.45, 525, 1020], [1.02, 525, 800], say([[.8, f.win[3]]]), all, ['party'])] },
    lose: { song: 'own', s: [
      shot(last, 8.5, [1.04, 525, 800], [1.3, 525, 960], say([[1, f.lose[0]]]), all),
      shot(at(3), 8, [1.3, 525, 900], [1.04, 525, 850], say([[.8, f.lose[1]]]), [0, 3]),
      shot(first, 9, [1.02, 525, 800], [1.2, 525, 700], say([[.8, f.lose[2]]]), [])] },
  }
  b.ch.forEach((c, i) => { reels[`c${i}`] = { song: 'own', s: [{ ...shot(scenes[i], 8.5, i % 2 ? [1.3, 525, 980] : [1.04, 525, 760], i % 2 ? [1.04, 525, 800] : [1.3, 525, 980], say([[2.6, c.film?.[0]], [5.6, c.film?.[1]]]), [i % 4, (i + 1) % 4]), h: i }] } })
  return reels
}
/** 角色：一個一個走進來，再原地小小地晃 */
const folksOf = (dolls: string[]): LongFilm['folks'] => (g, s, u) => {const who=s.who||[],n=who.length,X=n===4?[205,415,635,845]:n===2?[330,720]:[525],w=n===4?296:400;who.forEach((r,j)=>{const m=artOf(dolls[r]);if(!ready(m))return;const f=j>=n/2,a=ease((u-.2-j*.25)/1.5),x=X[j]+(1-a)*(f?620:-620),hop=(a<1?Math.abs(Math.sin(u*9+j))*16:Math.max(0,Math.sin(u*2.2+j*1.4))*(s.x.includes('party')?26:4)),q=w/344;
 g.globalAlpha=.26;g.fillStyle='#1A1626';g.beginPath();g.ellipse(x,1238,w*.23,w*.04,0,0,7);g.fill();g.globalAlpha=1;g.save();g.translate(x,1238-hop);g.scale(f?-q:q,q);g.drawImage(m,-172,-352,344,368);g.restore()});
 if(s.x.includes('party'))for(let j=0;j<70;j++){const t=fr(rnd(j)+u*.13);g.save();g.translate(rnd(j+90)*1050+Math.sin(u*2+j)*22,200+t*1150);g.rotate(u*3+j);g.globalAlpha=.9;g.fillStyle=['#F2B91D','#D1483F','#7FC3B0','#FFF6DA'][j%4];g.fillRect(-8,-5,16,10);g.restore()}g.globalAlpha=1}
/** 配樂：三種氣氛各一首。b 一拍幾秒、r 每小節的低音、n 旋律 */
const TUNE: Record<MoodName, { b: number; r: number[]; n: Note[] }> = {搞笑:{b:.34,r:[48,43,41,43,48,43,43,48],n:[[0,67,1],[1,72,.5],[1.5,71,.5],[2,72,1],[3,76,1],[4,74,1],[5,71,.5],[5.5,70,.5],[6,71,1],[7,67,1],[8,69,1],[9,72,.5],[9.5,71,.5],[10,72,1],[11,77,1],[12,76,.5],[12.5,74,.5],[13,72,1],[14,74,1],[16,67,1],[17,72,.5],[17.5,71,.5],[18,72,1],[19,76,1],[20,79,1],[21,74,.5],[21.5,73,.5],[22,74,1],[23,71,1],[24,65,.5],[24.5,67,.5],[25,69,.5],[25.5,71,.5],[26,74,1],[27,71,1],[28,72,1],[29,67,1],[30,72,2]]},
 懸疑:{b:.52,r:[45,45,41,40,45,45,40,45],n:[[0,69,2],[2,72,1],[3,71,1],[4,69,2],[6,64,2],[8,65,2],[10,69,1],[11,68,1],[12,64,3],[16,69,2],[18,72,1],[19,74,1],[20,76,3],[23,74,1],[24,72,1],[25,71,1],[26,68,2],[28,69,4]]},
 溫馨:{b:.5,r:[41,38,46,41,41,38,48,41],n:[[0,65,1],[1,69,1],[2,72,2],[4,74,1],[5,72,1],[6,69,2],[8,70,1],[9,74,1],[10,77,1.5],[11.5,74,.5],[12,72,3],[16,65,1],[17,69,1],[18,72,2],[20,74,1],[21,77,1],[22,74,2],[24,70,1],[25,69,1],[26,67,1],[27,64,1],[28,65,4]]}}
const songOf = (mood: MoodName): LongFilm['song'] => ({ nt, hz, pad, tick, box, T }, id) => {const M=TUNE[mood],b=M.b*(id==='lose'?1.25:1),fun=mood==='搞笑',dark=mood==='懸疑';if(dark)tick(0,T-.6);
 for(let t0=.25,k=0;t0<T-.6;t0+=32*b,k++){M.r.forEach((m,i)=>{const t=t0+i*4*b;if(t>T-1)return;if(fun)for(let j=0;j<4;j++)j%2?[12,16,19].forEach(n=>nt(t+j*b,hz(m+n),.14,.045,'triangle')):nt(t+j*b,hz(m-(j?5:0)),.3,.17,'triangle');else pad(t,m,Math.min(4*b+.2,T-t),dark?.055:.045)});
  M.n.forEach(([p,m,d])=>{const t=t0+p*b;if(t>T-.9)return;if(fun)k%2?box(t,m,.13):nt(t,hz(m),Math.max(.16,d*b*.7),.13,'triangle',{wet:true});else box(t,m,dark?.12:.14)})}}
export function madeFilm(b: LongPlay): LongFilm {
  const look = madeLook(b), dolls = look.lk.map(l => `d${l}`)
  return { t: b.t, sub: b.sub, ch: look.ch, reels: cut(b, look.sc.map(s => `s_${SCENE[s]}`)), sun: {}, lamps: {}, steam: {}, dolls, folks: folksOf(dolls), song: songOf(look.mood) }
}
