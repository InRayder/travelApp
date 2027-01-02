/** 抵達動畫的聲音：全部當場合成，沒有用現成的音樂或音效 */
import { ref } from 'vue'

const KEY = 'easy_trip_arrive_mute'
export const mute = ref(false)
try { mute.value = localStorage.getItem(KEY) === '1' } catch { /* 不能存就每次都有聲音 */ }
export function toggleMute() {
    mute.value = !mute.value
    try { localStorage.setItem(KEY, mute.value ? '1' : '') } catch { /* 下次再問一次就好 */ }
    if (mute.value) hush()
    else unlock()
}

let ac: AudioContext | null = null, out: DynamicsCompressorNode, wet: GainNode
let live: AudioScheduledSourceNode[] = []

/** 要在按下去的時候呼叫，不然手機不讓放聲音 */
export function unlock() {
    if (mute.value || typeof AudioContext === 'undefined') return
    try {
        if (!ac) {
            ac = new AudioContext()
            out = ac.createDynamicsCompressor()
            out.threshold.value = -14
            out.connect(ac.destination)
            // 空間感：三秒慢慢變小的雜訊當殘響
            const n = ac.sampleRate * 3 | 0, b = ac.createBuffer(2, n, ac.sampleRate)
            for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2 }
            const v = ac.createConvolver()
            v.buffer = b
            wet = ac.createGain()
            wet.gain.value = .5
            wet.connect(v).connect(out)
        }
        void ac.resume().catch(() => {})
    } catch (e) { console.warn('[arrive] 沒有聲音', e) }
}

export function hush() {
    for (const o of live) try { o.stop() } catch { /* 已經停了 */ }
    live = []
}

function kit(c: AudioContext) {
    const env = (t: number, rise: number, peak: number, fall: number) => {
        const g = c.createGain()
        g.gain.setValueAtTime(.0001, t)
        g.gain.exponentialRampToValueAtTime(peak, t + rise)
        g.gain.exponentialRampToValueAtTime(.0001, t + rise + fall)
        g.connect(out); g.connect(wet)
        return g
    }
    const osc = (type: OscillatorType, hz: number, t: number, len: number, to: AudioNode, detune = 0) => {
        const o = c.createOscillator()
        o.type = type
        o.frequency.setValueAtTime(hz, t)
        o.detune.value = detune
        o.connect(to)
        o.start(t); o.stop(t + len)
        live.push(o)
        return o
    }
    const pluck = (hz: number, t: number, v: number) => {
        osc('sine', hz, t, 2.6, env(t, .006, v, 2.2))
        osc('triangle', hz * 2, t, 1, env(t, .004, v * .25, .7))
        osc('sine', hz * 5.4, t, .2, env(t, .002, v * .12, .12))
    }
    const noise = (t: number, len: number, v: number, hz: number) => {
        const n = c.sampleRate * len | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0)
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
        s.buffer = b; f.type = 'bandpass'; f.frequency.value = hz; g.gain.value = v
        s.connect(f).connect(g).connect(out)
        s.start(t)
        live.push(s)
    }
    const drum = (t: number, v: number) => {
        osc('sine', 96, t, 2, env(t, .008, v, 1.5)).frequency.exponentialRampToValueAtTime(44, t + .22)
        noise(t, .09, v * .5, 320)
    }
    const pad = (notes: number[], t: number, len: number, v: number) => notes.forEach(hz => {
        const g = c.createGain(), l = c.createBiquadFilter()
        l.type = 'lowpass'
        l.frequency.setValueAtTime(300, t)
        l.frequency.linearRampToValueAtTime(1500, t + 2.4)
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(v, t + 1.3)
        g.gain.setValueAtTime(v, t + len - 2.2)
        g.gain.linearRampToValueAtTime(0, t + len)
        l.connect(g); g.connect(out); g.connect(wet)
        for (const d of [-6, 6]) osc('triangle', hz, t, len + .1, l, d)
    })
    return { pluck, noise, drum, pad }
}

/** full：第一次到的完整版；不然是短短幾個音 */
export function play(full: boolean) {
    if (!ac || mute.value) return
    hush()
    const { pluck, noise, drum, pad } = kit(ac), t = ac.currentTime + .03, D = 146.83
    noise(t, .05, .5, 3200); noise(t + .09, .06, .35, 2200)
    if (!full) {
        pad([D, D * 1.5], t + .2, 4, .035)
        for (const [m, at] of [[3, .5], [4, .72], [5, .98]]) pluck(D * m, t + at, .16)
        return
    }
    drum(t + .5, .7)
    pad([D / 2, D, D * 1.5, D * 2.25, D * 2.5], t + .5, 8, .04)
    // 一個音一個音往上爬，最後打開
    ;[[2, 1.75], [3, 2], [3.375, 2.25], [5, 2.5], [4.5, 3], [6, 3.3]].forEach(([m, at], i) => pluck(D * m, t + at, .15 + i * .012))
    drum(t + 3.3, .45)
    for (const m of [4, 5, 9]) pluck(D * m, t + 3.34, .07)
}
/** 貼紙貼上去 */
export function thump() {
    if (!ac || mute.value) return
    const { drum, noise } = kit(ac)
    drum(ac.currentTime, .3); noise(ac.currentTime, .05, .4, 900)
}
