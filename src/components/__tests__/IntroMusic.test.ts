// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeMusic } from '../intro/music'

const nodes: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
let ctx: FakeContext
const gain = { gain: { value: 1, setTargetAtTime: vi.fn() }, connect: vi.fn() }
class FakeContext {
    state = 'suspended'
    currentTime = 0
    destination = {}
    constructor() { ctx = this }
    resume = vi.fn(async () => { this.state = 'running' })
    close = vi.fn(async () => {})
    createGain = () => gain
    decodeAudioData = async () => ({ duration: 60 })
    createBufferSource = () => { const n = { start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(), buffer: null }; nodes.push(n); return n }
}
const settle = () => new Promise(r => setTimeout(r, 5))

beforeEach(() => { nodes.length = 0; vi.stubGlobal('AudioContext', FakeContext) })
afterEach(() => vi.unstubAllGlobals())

describe('開場影片的配樂', () => {
    it('按下去就啟動；下載慢的時候晚點接上，從畫面現在的位置播，之後不會一直重來', async () => {
        let done = (_: unknown) => {}
        vi.stubGlobal('fetch', vi.fn(() => new Promise(r => { done = r })))
        const m = makeMusic('/x.mp3')
        m.unlock()
        expect(ctx.resume).toHaveBeenCalledTimes(1)
        await settle()
        m.sync(1)
        expect(nodes).toHaveLength(0)
        done({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })
        await settle()
        ctx.currentTime = 3
        m.sync(3)
        expect(nodes[0].start).toHaveBeenCalledWith(0, 3)
        for (let i = 1; i <= 50; i++) { ctx.currentTime = 3 + i / 10; m.sync(3 + i / 10 - .1) }
        expect(nodes).toHaveLength(1)
        // 畫面卡住過，差太多才重新對齊
        ctx.currentTime = 10
        m.sync(9)
        expect(nodes[0].stop).toHaveBeenCalled()
        expect(nodes[1].start).toHaveBeenCalledWith(0, 9)
        // 切出去再回來：停掉，回來從原本的地方接
        m.stop()
        ctx.state = 'interrupted'
        m.sync(9)
        expect(nodes).toHaveLength(2)
        m.unlock()
        await settle()
        m.sync(9)
        expect(nodes[2].start).toHaveBeenCalledWith(0, 9)
        m.stop()
        m.sync(-.002)
        expect(nodes[3].start).toHaveBeenCalledWith(0, 0)
        m.destroy()
        expect(ctx.close).toHaveBeenCalled()
    })

    it('iPad 開了靜音模式也照播；沒網路就安靜', async () => {
        const session = { type: 'auto' }
        Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true })
        vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
        const m = makeMusic('/x.mp3')
        m.mute(true)
        m.unlock()
        expect(session.type).toBe('playback')
        expect(gain.gain.value).toBe(0)
        await settle()
        m.sync(1)
        expect(nodes).toHaveLength(0)
        m.destroy()
        expect(session.type).toBe('auto')
        Reflect.deleteProperty(navigator, 'audioSession')
    })
})
