/** 祕密行動的聲音：拆信、小遊戲、短片的配樂。全部現場合成，不用檔案 */
import { ref } from 'vue'
import type { StoryId } from '../../utils/secret'

const KEY = 'easy_trip_secret_mute'
export const mute = ref(false)
try { mute.value = localStorage.getItem(KEY) === '1' } catch { /* 不能存就每次都有聲音 */ }

let ac: AudioContext | null = null
/** 要在按下去的時候呼叫，不然手機不讓放聲音 */
function ctx(): AudioContext | null {
  if (mute.value) return null
  try {
    ac ||= new AudioContext()
    void ac.resume()
    return ac
  } catch { return null }
}

/** 拆信：蠟裂開、紙滑出來、兩個輕輕的音 */
export function ringLetter() { const c = ctx(); if (c) ring(c, c.currentTime + .02) }
function ring(c: AudioContext, t: number) {
  const out = c.createGain(); out.gain.value = .8; out.connect(c.destination);
  const noise = (at: number, len: number, type: BiquadFilterType, f0: number, f1: number, q: number, vol: number, rise: number) => {
    const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = b; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + rise); g.gain.exponentialRampToValueAtTime(.0001, at + len);
    n.connect(f).connect(g).connect(out); n.start(at);
  };
  const tone = (at: number, hz: number, vol: number, len: number, type: OscillatorType = 'sine') => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = hz;
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + len);
    o.connect(g).connect(out); o.start(at); o.stop(at + len + .02);
  };
  noise(t, .05, 'highpass', 1800, 2600, .7, .5, .002); noise(t + .055, .04, 'highpass', 2600, 3600, .7, .3, .002); tone(t, 150, .35, .07, 'triangle');
  noise(t + .22, .2, 'bandpass', 1400, 2600, .8, .22, .06);
  noise(t + .48, .38, 'bandpass', 1800, 4200, .9, .26, .16);
  tone(t + .86, 783.99, .16, .5); tone(t + 1, 1174.66, .15, .8); tone(t + 1, 2349.32, .03, .5);
}


export function beep(hz: number, len = .16) {
  const c = ctx()
  if (!c) return
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + .01
  o.frequency.value = hz
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02)
}

// ---- 配樂：一格是半拍。bpm 速度、bar 幾格換一次和弦、mel 主旋律（MIDI 音高，0 休息）、ch 和弦、bs 低音、pc 打擊 ----
export type ThemeId = StoryId | 'win' | 'lose' | 'solo'
interface Theme { bpm: number; bar: number; w: OscillatorType; len: number; once?: boolean; /** 和弦拆開彈 */ arp?: number; /** 三拍 */ waltz?: number; mel: number[]; ch: number[][]; bs: number[]; pc: string }
const THEME: Record<ThemeId, Theme> = {
  spy: { bpm: 116, bar: 8, w: 'triangle', len: .16, mel: [69, 0, 0, 72, 0, 71, 0, 68, 69, 0, 0, 0, 64, 0, 0, 0, 67, 0, 0, 70, 0, 69, 0, 65, 64, 0, 0, 68, 0, 71, 0, 0], ch: [[57, 60, 64], [57, 60, 64], [55, 58, 62], [52, 56, 59]], bs: [1, 0, 0, 0, 1, 0, 0, 1], pc: '..t...t.' },
  all: { bpm: 126, bar: 8, w: 'square', len: .1, mel: [72, 0, 76, 0, 79, 76, 0, 72, 74, 0, 71, 0, 67, 0, 0, 0, 72, 0, 77, 0, 81, 77, 0, 72, 79, 77, 76, 74, 72, 0, 0, 0], ch: [[48, 55, 64], [55, 59, 62], [53, 57, 60], [48, 55, 64]], bs: [1, 0, 1, 0, 1, 0, 1, 0], pc: 'k.t.k.t.' },
  pin: { bpm: 104, bar: 8, w: 'sine', len: .3, mel: [74, 0, 0, 0, 77, 0, 76, 0, 74, 0, 0, 0, 69, 0, 0, 0, 72, 0, 0, 0, 74, 0, 70, 0, 69, 0, 0, 0, 0, 0, 0, 0], ch: [[50, 53, 57], [50, 53, 57], [46, 50, 53], [45, 49, 52]], bs: [1, 1, 0, 1, 0, 0, 1, 0], arp: 1, pc: 't.t.t.t.' },
  bomb: { bpm: 138, bar: 8, w: 'sawtooth', len: .1, mel: [64, 64, 0, 64, 67, 0, 64, 0, 64, 64, 0, 64, 70, 0, 69, 0, 64, 64, 0, 64, 67, 0, 64, 0, 71, 0, 70, 0, 69, 0, 67, 0], ch: [[52, 55, 59], [52, 55, 58], [48, 52, 55], [47, 51, 54]], bs: [1, 0, 1, 0, 1, 0, 1, 0], pc: 'ktttkttt' },
  case0: { bpm: 92, bar: 8, w: 'sine', len: .5, mel: [76, 0, 72, 0, 69, 0, 72, 0, 74, 0, 71, 0, 67, 0, 0, 0, 72, 0, 69, 0, 65, 0, 69, 0, 71, 0, 68, 0, 64, 0, 0, 0], ch: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]], bs: [1, 0, 0, 0, 0, 0, 0, 0], arp: 1, pc: '........' },
  case1: { bpm: 84, bar: 8, w: 'triangle', len: .6, mel: [69, 0, 70, 0, 74, 0, 0, 76, 74, 0, 70, 69, 0, 0, 0, 0, 65, 0, 64, 0, 62, 0, 64, 65, 69, 0, 0, 0, 62, 0, 0, 0], ch: [[50, 57, 62], [50, 57, 62], [46, 53, 58], [50, 57, 62]], bs: [1, 0, 0, 0, 0, 0, 1, 0], pc: '....w...' },
  case2: { bpm: 156, bar: 6, w: 'triangle', len: .28, mel: [74, 0, 0, 0, 77, 0, 81, 0, 0, 0, 0, 0, 82, 0, 81, 0, 79, 0, 77, 0, 0, 0, 0, 0, 76, 0, 0, 0, 79, 0, 82, 0, 0, 0, 81, 0, 77, 0, 76, 0, 73, 0, 74, 0, 0, 0, 0, 0], ch: [[50, 53, 57], [50, 53, 57], [43, 50, 58], [50, 53, 57], [48, 52, 55], [45, 49, 55], [45, 49, 55], [50, 53, 57]], bs: [1, 0, 0, 0, 0, 0], waltz: 1, pc: '..t.t.' },
  case3: { bpm: 132, bar: 8, w: 'triangle', len: .18, mel: [76, 0, 79, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0, 0, 0, 0, 77, 0, 81, 77, 0, 76, 0, 74, 0, 76, 0, 74, 0, 71, 0, 0], ch: [[48, 52, 59], [57, 60, 64], [50, 53, 60], [55, 59, 65]], bs: [1, 0, 0, 1, 1, 0, 0, 1], pc: 't.tt.t.t' },
  s2: { bpm: 96, bar: 6, w: 'triangle', len: .4, mel: [72, 0, 76, 0, 79, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0, 67, 0, 0, 0, 0, 0, 69, 0, 72, 0, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0, 74, 0, 67, 0, 72, 0, 0, 0, 0, 0], ch: [[48, 52, 55], [53, 57, 60], [48, 52, 55], [55, 59, 62], [53, 57, 60], [50, 53, 57], [55, 59, 65], [48, 52, 55]], bs: [1, 0, 0, 0, 0, 0], waltz: 1, pc: '......' },
  s3: { bpm: 76, bar: 8, w: 'sine', len: .7, mel: [64, 0, 0, 0, 71, 0, 69, 0, 67, 0, 0, 0, 0, 0, 0, 0, 66, 0, 0, 0, 69, 0, 67, 0, 64, 0, 0, 0, 59, 0, 0, 0], ch: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [52, 55, 59]], bs: [1, 0, 0, 0, 0, 0, 0, 0], arp: 1, pc: 'w.......' },
  s4: { bpm: 88, bar: 6, w: 'sine', len: .45, mel: [74, 0, 0, 71, 0, 0, 67, 0, 69, 71, 0, 0, 72, 0, 0, 69, 0, 0, 66, 0, 67, 69, 0, 0, 71, 0, 0, 74, 0, 0, 76, 0, 74, 71, 0, 0, 69, 0, 71, 69, 0, 66, 67, 0, 0, 0, 0, 0], ch: [[43, 50, 59], [43, 50, 59], [48, 52, 57], [50, 54, 57], [43, 50, 59], [48, 52, 55], [50, 54, 60], [43, 50, 59]], bs: [1, 0, 0, 1, 0, 0], arp: 1, pc: 't..t..' },
  s5: { bpm: 120, bar: 8, w: 'square', len: .12, mel: [65, 0, 69, 0, 72, 0, 0, 69, 70, 0, 67, 0, 64, 0, 0, 0, 65, 0, 69, 0, 74, 0, 0, 72, 70, 69, 67, 64, 65, 0, 0, 0], ch: [[53, 57, 60], [48, 52, 58], [50, 53, 57], [48, 52, 58]], bs: [1, 0, 0, 1, 1, 0, 1, 0], pc: 'k.tw..t.' },
  s6: { bpm: 112, bar: 8, w: 'triangle', len: .3, mel: [69, 0, 0, 0, 72, 0, 76, 0, 74, 0, 0, 72, 0, 0, 0, 0, 65, 0, 0, 0, 69, 0, 72, 0, 71, 0, 0, 67, 0, 0, 0, 0], ch: [[45, 52, 60], [50, 53, 57], [41, 48, 57], [43, 50, 59]], bs: [1, 1, 0, 1, 1, 1, 0, 1], pc: 't.ttt.tt' },
  // 滴答聲當底
  s7: { bpm: 100, bar: 8, w: 'triangle', len: .34, mel: [62, 0, 0, 65, 0, 0, 69, 0, 68, 0, 0, 0, 65, 0, 0, 0, 62, 0, 0, 65, 0, 0, 70, 0, 69, 0, 0, 0, 61, 0, 0, 0], ch: [[50, 53, 57], [46, 53, 56], [43, 50, 58], [45, 49, 55]], bs: [1, 0, 0, 0, 1, 0, 0, 0], pc: 't.t.t.t.' },
  // 昨天的旅人：慢慢走，和弦一個一個彈
  solo: { bpm: 80, bar: 8, w: 'triangle', len: .8, mel: [76, 0, 0, 74, 72, 0, 67, 0, 69, 0, 0, 72, 67, 0, 0, 0, 65, 0, 0, 69, 72, 0, 74, 0, 71, 0, 0, 67, 0, 0, 0, 0], ch: [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]], bs: [1, 0, 0, 0, 0, 0, 0, 0], arp: 1, pc: '........' },
  win: { bpm: 144, bar: 8, w: 'square', len: .16, once: true, mel: [67, 67, 67, 72, 0, 76, 0, 79, 0, 76, 79, 0, 84, 0, 0, 0], ch: [[48, 55, 64], [48, 55, 64]], bs: [1, 0, 1, 0, 1, 0, 1, 0], pc: 'k.t.k.t.' },
  lose: { bpm: 88, bar: 8, w: 'sawtooth', len: .34, once: true, mel: [67, 0, 66, 0, 65, 0, 64, 64, 64, 0, 0, 0, 0, 0, 0, 0], ch: [[51, 55, 58], [48, 52, 55]], bs: [1, 0, 0, 0, 1, 0, 0, 0], pc: '........' },
}
const HZM = (m: number) => 440 * 2 ** ((m - 69) / 12)
function playStep(c: AudioContext, out: AudioNode, T: Theme, n: number, t: number) {
  const L = T.mel.length, i = n % L, b = i % T.bar, ch = T.ch[Math.floor(i / T.bar) % T.ch.length], sp = 30 / T.bpm;
  const v = (hz: number, type: OscillatorType, vol: number, len: number, at = t) => { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = type; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = Math.min(5000, hz * 5); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(f).connect(g).connect(out); o.start(at); o.stop(at + len + .03) };
  const nz = (vol: number, len: number, hz: number) => { const u = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = u.getChannelData(0); for (let q = 0; q < d.length; q++) d[q] = (Math.random() * 2 - 1) * (1 - q / d.length) ** 3; const o = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); o.buffer = u; f.type = 'highpass'; f.frequency.value = hz; g.gain.value = vol; o.connect(f).connect(g).connect(out); o.start(t) };
  if (T.mel[i]) v(HZM(T.mel[i]), T.w, T.w === 'square' || T.w === 'sawtooth' ? .1 : .24, T.len + sp * .6);
  if (T.bs[b % T.bs.length]) v(HZM(ch[0] - 12), 'triangle', .26, sp * 1.7);
  if (T.arp) v(HZM(ch[b % 3] + 12), 'triangle', .07, .3); else if (T.waltz ? b === 2 || b === 4 : b === 4) ch.slice(1).forEach(m => v(HZM(m + 12), 'triangle', .06, sp * 1.4));
  const p = T.pc[b]; if (p === 't') nz(.09, .04, 6000); if (p === 'w') { v(880, 'triangle', .12, .07); v(620, 'triangle', .1, .09, t + .012) } if (p === 'k') v(62, 'sine', .4, .14);
}

let now: { k: ThemeId; g: GainNode; n: number; at: number; t: number } | null = null
let want: ThemeId | '' = ''
function hush() {
  if (!now || !ac) return
  const m = now
  now = null
  clearInterval(m.t)
  m.g.gain.setTargetAtTime(0, ac.currentTime, .12)
  setTimeout(() => m.g.disconnect(), 900)
}
/** 放哪一首；空字串是停。同一首就接著放，不重頭 */
export function playMusic(k: ThemeId | '') {
  want = k
  if (now?.k === k && !mute.value) return
  hush()
  const c = k ? ctx() : null
  if (!c || !k) return
  const g = c.createGain(), T = THEME[k]
  g.gain.value = 1.1
  g.connect(c.destination)
  const me = now = { k, g, n: 0, at: c.currentTime + .08, t: 0 }
  const more = () => { while (now === me && me.at < c.currentTime + .7 && !(T.once && me.n >= T.mel.length)) { playStep(c, g, T, me.n++, me.at); me.at += 30 / T.bpm } }
  more()
  me.t = window.setInterval(more, 200)
}
export function toggleMute() {
  mute.value = !mute.value
  try { localStorage.setItem(KEY, mute.value ? '1' : '0') } catch { /* 不能存就算了 */ }
  if (mute.value) hush(); else playMusic(want)
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else if (want) playMusic(want) })
