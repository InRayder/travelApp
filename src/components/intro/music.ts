/** 開場影片的配樂。
 * 用 Web Audio 整首解碼好再播，不用 <audio>：iPad 上「先靜音啟動、之後才打開聲音」和「播放中一直跳時間」都可能變成沒聲音。
 * 畫面的時間為準：下載好才出聲，從畫面現在的位置接著播。 */
export interface Music {
  /** 一定要在使用者按下去的當下呼叫，瀏覽器才准出聲 */
  unlock(): void
  /** 播放中每一格呼叫：還沒播就從 t 開始，差太多就重新對齊 */
  sync(t: number): void
  mute(on: boolean): void
  stop(): void
  destroy(): void
}

const FADE = .03
/** 差這麼多秒才重新對齊；太小會一直重來 */
const DRIFT = .25

export function makeMusic(url: string): Music {
  // 封面還在時就先下載
  let file: Promise<ArrayBuffer | null> | null = load()
  let ctx: AudioContext | null = null, gain: GainNode | null = null, song: AudioBuffer | null = null
  let node: AudioBufferSourceNode | null = null, zero = 0, muted = false, gone = false

  // 沒網路就安靜地播完
  function load() {
    return fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
  }
  async function decode(c: AudioContext) {
    const data = await file
    file = null
    if (!data || gone) return
    try { song = await c.decodeAudioData(data) } catch (e) { console.warn('[intro] 配樂打不開', e) }
  }
  function halt() {
    try { node?.stop() } catch { /* 已經播完 */ }
    node?.disconnect()
    node = null
  }
  const wake = () => { if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}) }

  return {
    unlock() {
      if (!ctx) {
        if (typeof AudioContext === 'undefined') return
        // iPad、iPhone 開了靜音模式時，Web Audio 預設不出聲；說明這是「播放音樂」就會照常播
        const session = (navigator as { audioSession?: { type: string } }).audioSession
        try { if (session) session.type = 'playback' } catch { /* 舊版沒有 */ }
        ctx = new AudioContext()
        gain = ctx.createGain()
        gain.gain.value = muted ? 0 : 1
        gain.connect(ctx.destination)
        void decode(ctx)
      }
      wake()
    },
    sync(time) {
      // 第一格的時間可能比 0 早一點點，start 不收負的
      const t = Math.max(0, time)
      if (!ctx || !gain || !song || ctx.state !== 'running') return
      if (node && Math.abs(ctx.currentTime - zero - t) <= DRIFT) return
      halt()
      if (t >= song.duration) return
      node = ctx.createBufferSource()
      node.buffer = song
      node.connect(gain)
      node.start(0, t)
      zero = ctx.currentTime - t
    },
    mute(on) {
      muted = on
      if (ctx && gain) gain.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, FADE / 3)
    },
    stop: halt,
    destroy() {
      gone = true
      halt()
      const session = (navigator as { audioSession?: { type: string } }).audioSession
      try { if (ctx && session) session.type = 'auto' } catch { /* 舊版沒有 */ }
      void ctx?.close().catch(() => {})
      ctx = null
    }
  }
}
