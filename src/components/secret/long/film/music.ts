/**
 * 長篇劇本殺的配樂。全部現場合成，不用檔案；曲子是自己寫的。
 * 《第五位客人》用這裡的三拍子〈老朋友的歌〉，最高的那個音口琴吹不出來；另外兩種在 photoFilm.ts、madeFilm.ts。
 */
import { lengthOf, type LongFilm } from './engine'

/** 第幾拍、MIDI 音高、幾拍長 */
export type Note = [at: number, midi: number, beats: number]
interface More { lp?: number; at?: number; hold?: boolean; wet?: boolean; pan?: number }
/** 寫曲子用的樂器：nt 一個音、pad 和弦墊底、tick 時鐘、box 音樂盒、noise 風和雨。t 都是影片的第幾秒 */
export interface MusicKit {
  nt: (t: number, hz: number, d: number, vol: number, type?: OscillatorType, o?: More) => void
  hz: (midi: number) => number
  pad: (t: number, midi: number, d: number, vol?: number) => void
  tick: (from: number, to: number) => void
  box: (t: number, midi: number, vol?: number) => void
  noise: (t: number, d: number, hz: number, q: number, vol: number, sweep?: boolean) => void
  /** 影片幾秒 */ T: number
}
const SONG: Note[] = [[0,69,2],[2,66,1],[3,71,2],[5,69,1],[6,74,1],[7,73,1],[8,71,1],[9,69,3],[12,67,2],[14,71,1],[15,69,2],[17,66,1],[18,64,1],[19,66,1],[20,67,1],[21,64,3],[24,69,2],[26,66,1],[27,71,2],[29,74,1],[30,78,2],[32,76,1],[33,74,3],[36,71,1],[37,74,1],[38,71,1],[39,69,2],[41,66,1],[42,64,1],[43,66,1],[44,64,1],[45,62,3]], CH = [50,55,50,57,55,50,52,57,50,55,47,50,55,50,57,50];
let ac: AudioContext | null = null
export interface Playing { mute: (off: boolean) => void; stop: () => void }
/** 從頭放。要在按下去的時候呼叫，不然手機不讓放聲音 */
export function playMusic(F: LongFilm, id: string, off: boolean): Playing | null {
 try { ac ||= new AudioContext() } catch { return null }
 const AC = ac, from = 0
 void AC.resume()
 const out = AC.createGain(), cp = AC.createDynamicsCompressor()
 out.gain.value = off ? 0 : .9
 out.connect(cp).connect(AC.destination)
 const T = lengthOf(F, id), t0 = AC.currentTime + .06, hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
 const dl=AC.createDelay(1),dg=AC.createGain(),dw=AC.createGain();dl.delayTime.value=.31;dg.gain.value=.32;dw.gain.value=.3;dl.connect(dg).connect(dl);dl.connect(dw).connect(out);
 const nt: MusicKit['nt'] = (t, f, d, v, ty = 'sine', o = {}) => {if(t<from-.01||t>T-.1)return;const a=t0+t,O=AC.createOscillator(),G=AC.createGain();O.type=ty;O.frequency.value=f;let n: AudioNode=O;if(o.lp){const l=AC.createBiquadFilter();l.type='lowpass';l.frequency.value=o.lp;O.connect(l);n=l}G.gain.setValueAtTime(0,a);G.gain.linearRampToValueAtTime(v,a+(o.at||.004));if(o.hold){G.gain.setValueAtTime(v,a+Math.max(o.at||.004,d-.12));G.gain.linearRampToValueAtTime(0,a+d)}else G.gain.exponentialRampToValueAtTime(.0004,a+d);n.connect(G);if(o.pan&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=o.pan;G.connect(p).connect(out)}else G.connect(out);if(o.wet)G.connect(dl);O.start(a);O.stop(a+d+.05)};
 const box = (t: number, m: number, v = .17) => {const f=hz(m+12),h=m===78?.5:1;nt(t,f,1.900,v*h,'sine',{wet:true});nt(t,f*3.010,.5,v*.22*h);nt(t,f*5.430,.14,v*.16);if(h<1)nt(t,f*1.012,1.200,v*.4)};
 const harp = (t: number, m: number, d: number, v = .06) => {if(m===78)return;for(const[k,g]of[[1,1],[1.006,.7],[2,.25]])nt(t,hz(m)*k,d,v*g,'sawtooth',{lp:1700,at:.07,hold:true,wet:true})};
 const pad = (t: number, m: number, d: number, v = .05) => [0,7,12].forEach((k,j)=>nt(t,hz(m+k),d,v/(1+j*.5),'triangle',{at:.5,hold:true,lp:900}));
 const bell = (t: number, v = .2) => [[1,1,4],[2.010,.5,2.600],[2.980,.36,1.800],[4.170,.2,1]].forEach(([k,g,d])=>nt(t,146.800*k,d,v*g,'sine',{wet:true}));
 const noise = (t: number, d: number, f: number, q: number, v: number, sw = false) => {if(t+d<from)return;const n=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),c=n.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=Math.random()*2-1;const s=AC.createBufferSource(),l=AC.createBiquadFilter(),G=AC.createGain(),a=t0+Math.max(t,from);s.buffer=n;s.loop=true;l.type='bandpass';l.frequency.value=f;l.Q.value=q;G.gain.setValueAtTime(0,a);G.gain.linearRampToValueAtTime(v,a+Math.min(.8,d/4));if(sw)for(let i=1;i<d;i+=1.700)l.frequency.linearRampToValueAtTime(f*(i%3.400<1.7?1.7:.8),a+i);G.gain.setValueAtTime(v,a+Math.max(.1,d-1));G.gain.linearRampToValueAtTime(0,a+d);s.connect(l).connect(G).connect(out);s.start(a);s.stop(a+d+.1)};
 const tick = (a: number, b: number) => {for(let i=0,t=a;t<b;t+=1,i++){nt(t,i%2?1500:1900,.045,.05,'square',{lp:2600});nt(t,i%2?210:260,.07,.07)}};
 const tune = (st: number, bt: number, a: number, b: number, fn: (t: number, m: number, d: number) => void) => SONG.forEach(([p,m,d])=>{if(p>=a&&p<b)fn(st+(p-a)*bt,m,d*bt)}),chords = (st: number, bt: number, a: number, b: number, v: number) => CH.forEach((m,i)=>{if(i*3>=a&&i*3<b)pad(st+(i*3-a)*bt,m-(m>52?12:0),bt*3+.2,v)});
 if (F.song) F.song({ nt, hz, pad, tick, box, noise, T }, id)
 else ({box(){const L=id==='open';if(L){noise(0,9,420,.8,.02,true);noise(9.700,9,75,1.500,.16);chords(1,.76,0,48,.045);tune(1,.76,0,48,(t,m)=>box(t,m))}else{chords(.3,.62,0,12,.045);tune(.3,.62,0,12,(t,m)=>box(t,m))}},
  far(){noise(0,T,300,1,.012,true);pad(0,38,T,.03);tune(1.200,.72,0,11,(t,m,d)=>{nt(t,hz(m-12),d,.13,'triangle',{lp:480,at:.09,hold:true,wet:true})})},
  low(){tick(0,2.400);[[0,43],[2.500,42],[5,38]].forEach(([t,m])=>pad(t,m,2.700,.075));[[2.600,66],[3.300,65],[5.600,62]].forEach(([t,m])=>box(t,m,.13))},
  light(){[0,1.240,2.480,3.720,4.960,6.200].forEach((t,i)=>{const r=[50,55,57,50,55,50][i];nt(t,hz(r),.5,.16,'triangle');[.41,.83].forEach(k=>[12,16,19].forEach(n=>nt(t+k,hz(r+n),.2,.05,'triangle')))});tune(.01,.41,0,18,(t,m)=>nt(t,hz(m+12),.28,.09,'triangle',{wet:true}))},
  wind(){noise(0,T,520,1.600,.13,true);noise(0,T,1500,3,.035,true);pad(.5,38,T-1,.05);tune(2.600,.8,0,6,(t,m)=>box(t,m-12,.08))},
  tick(){tick(0,T);pad(.4,43,3.800,.05);pad(4.200,45,4,.05);[[2.700,69],[4.200,66],[5.800,71],[7,69]].forEach(([t,m])=>box(t,m,.11))},
  end(){tick(0,1);for(let i=0;i<9;i++)bell(1+i*.9,.15);pad(9.200,43,4.800,.05);pad(14,45,5,.05);[[9.800,66],[12,69],[13.400,71],[16.300,74],[17.400,73],[18.500,69]].forEach(([t,m])=>box(t,m,.13));
   chords(19.500,.64,0,48,.055);tune(19.500,.64,0,24,(t,m)=>box(t,m,.15));tune(19.500+24*.64,.64,24,48,(t,m,d)=>{box(t,m,.15);harp(t,m,d*.96)});box(50.200,74,.13);pad(49.700,50,T-49.900,.05)},
  sad(){tick(0,1);for(let i=0;i<9;i++)bell(1+i*.9,.13);chords(9.800,.8,0,24,.045);tune(9.800,.8,0,24,(t,m)=>box(t,m,.12));box(29,62,.12)} } as Record<string, () => void>)[F.reels[id].song]?.()
 return {
  mute: on => { out.gain.value = on ? 0 : .9 },
  stop: () => { out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(0, AC.currentTime, .12); setTimeout(() => out.disconnect(), 700) },
 }
}
