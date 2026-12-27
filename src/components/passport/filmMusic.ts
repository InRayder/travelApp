/** 影片用的配樂：開場影片那首，剪到影片長度，最後慢慢收小。下載不到或打不開就沒有聲音 */
const RATE = 44100, FADE = 2
export async function filmMusic(url: string, seconds: number): Promise<AudioBuffer | null> {
    try {
        const res = await fetch(url)
        if (!res.ok) return null
        const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), node = ctx.createBufferSource(), gain = ctx.createGain()
        node.buffer = await ctx.decodeAudioData(await res.arrayBuffer())
        gain.gain.setValueAtTime(1, Math.max(0, seconds - FADE))
        gain.gain.linearRampToValueAtTime(0, seconds)
        node.connect(gain).connect(ctx.destination)
        node.start()
        return await ctx.startRendering()
    } catch (e) {
        console.warn('[year] 配樂打不開', e)
        return null
    }
}
