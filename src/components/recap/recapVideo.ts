/**
 * 把回顧圖卡做成直式 mp4（H.264，IG 收得下）。整段在手機裡算，不上傳。
 *
 * 用 WebCodecs 一格一格編碼，不用 MediaRecorder 錄畫面：不必等影片真的播完，也不會因為手機卡頓而掉格。
 * 同一時間最多只留兩張圖卡在記憶體，做完的馬上放掉。這個檔案只在要做影片時才載入。
 */
import { AudioBufferSource, BufferTarget, canEncodeAudio, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny'
import { layersAt, videoSeconds, VIDEO_FPS } from '../../utils/recapVideoPlan'

export class VideoUnsupportedError extends Error { override name = 'VideoUnsupportedError' }

/** 先試 1080p，手機編不動再用 720p */
const SIZES = [{ width: 1080, height: 1920, bitrate: 5_000_000 }, { width: 720, height: 1280, bitrate: 3_000_000 }]

export async function renderRecapVideo(o: {
    cards: number
    /** 一張停幾秒 */
    sec: number
    /** 畫第 i 張圖卡（1080×1920）；影片是一張張靜態圖卡淡入 */
    draw: (i: number) => HTMLCanvasElement
    /** 會動的風格：直接畫第 t 秒的整個畫面（座標 1080×1920），有給就不用 draw */
    frame?: (ctx: CanvasRenderingContext2D, t: number) => void
    /** 沒給就照張數算 */
    seconds?: number
    /** 配樂；瀏覽器編不出 AAC 就做沒聲音的 */
    audio?: AudioBuffer | null
    /** 做出來的影片有沒有聲音 */
    onSound?: (on: boolean) => void
    onProgress?: (ratio: number) => void
    signal: AbortSignal
}): Promise<Blob> {
    let size: typeof SIZES[number] | undefined
    for (const s of SIZES) if (await canEncodeVideo('avc', s).catch(() => false)) { size = s; break }
    if (!size) throw new VideoUnsupportedError('這個瀏覽器做不了影片')
    const { width, height, bitrate } = size

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { alpha: false })!
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
    const source = new CanvasSource(canvas, { codec: 'avc', bitrate, keyFrameInterval: 2 })
    output.addVideoTrack(source, { frameRate: VIDEO_FPS })

    const sound = o.audio && await canEncodeAudio('aac', { numberOfChannels: o.audio.numberOfChannels, sampleRate: o.audio.sampleRate, bitrate: 128_000 }).catch(() => false)
        ? new AudioBufferSource({ codec: 'aac', bitrate: 128_000 }) : null
    if (sound) output.addAudioTrack(sound)
    o.onSound?.(!!sound)

    const live = new Map<number, HTMLCanvasElement>()
    const release = (i: number) => {
        const c = live.get(i)
        if (c) { c.width = c.height = 0; live.delete(i) }
    }
    try {
        await output.start()
        if (sound) { await sound.add(o.audio!); sound.close() }
        const frames = Math.round((o.seconds ?? videoSeconds(o.cards, o.sec)) * VIDEO_FPS)
        for (let f = 0; f < frames; f++) {
            o.signal.throwIfAborted()
            if (o.frame) {
                ctx.setTransform(width / 1080, 0, 0, height / 1920, 0, 0)
                o.frame(ctx, f / VIDEO_FPS)
            } else {
                const layers = layersAt(f / VIDEO_FPS, o.cards, o.sec)
                for (const i of [...live.keys()]) if (i < layers[0].card) release(i)
                for (const l of layers) {
                    if (!live.has(l.card)) live.set(l.card, o.draw(l.card))
                    const w = width * l.scale, h = height * l.scale
                    ctx.globalAlpha = l.alpha
                    ctx.drawImage(live.get(l.card)!, (width - w) / 2, (height - h) / 2, w, h)
                }
            }
            await source.add(f / VIDEO_FPS, 1 / VIDEO_FPS)
            // 讓畫面有空更新進度、收到「取消」
            if (f % 6 === 0) {
                o.onProgress?.(f / frames)
                await new Promise(r => setTimeout(r))
            }
        }
        await output.finalize()
        o.signal.throwIfAborted()
        o.onProgress?.(1)
        return new Blob([output.target.buffer!], { type: 'video/mp4' })
    } catch (e) {
        if (output.state !== 'finalized') await output.cancel().catch(() => {})
        throw e
    } finally {
        for (const i of [...live.keys()]) release(i)
        canvas.width = canvas.height = 0
    }
}
