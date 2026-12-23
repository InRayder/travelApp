/** 印章線條在 Worker 裡算，拉滑桿時畫面才不會卡住 */
import { runStampEngine, type StampLineOptions, type StampPixels } from './stampEngine'

const ctx = self as unknown as { onmessage: (e: MessageEvent<{ id: number; img: StampPixels; o: StampLineOptions }>) => void; postMessage: (m: unknown, t?: Transferable[]) => void }
ctx.onmessage = e => {
    const { id, img, o } = e.data
    try {
        const r = runStampEngine(img, o)
        ctx.postMessage({ id, r }, [r.ink.buffer])
    } catch (err) {
        ctx.postMessage({ id, err: String(err) })
    }
}
