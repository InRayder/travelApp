/** 印章線條在 Worker 裡算，拉滑桿時畫面才不會卡住 */
import { newStampMemo, runStampEngine, type StampLineOptions, type StampPixels } from './stampEngine'

const ctx = self as unknown as { onmessage: (e: MessageEvent<{ id: number; key: number; img: StampPixels; o: StampLineOptions }>) => void; postMessage: (m: unknown, t?: Transferable[]) => void }
const memo = newStampMemo()
ctx.onmessage = e => {
    const { id, key, img, o } = e.data
    try {
        const r = runStampEngine(img, o, memo, key)
        ctx.postMessage({ id, r }, [r.ink.buffer])
    } catch (err) {
        ctx.postMessage({ id, err: String(err) })
    }
}
