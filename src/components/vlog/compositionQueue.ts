/**
 * 構圖卡 3D 快照：依序產生（同一時間只開一個 WebGL context），並快取在記憶體
 */
import type { VlogShot } from '../../stores/trip'
import type { SimSubject } from '../../data/vlog/cameraPoses'
import type { SnapshotResult } from './three/sim3d'

const cache = new Map<string, Promise<SnapshotResult>>()
let chain: Promise<unknown> = Promise.resolve()

const PERSON_HINT = /你|另一半|孩子|朋友|主角|人|同伴|背影|表情|反應|口播/

/** 判斷構圖卡用「拍人」還是「拍風景」的示意場景 */
export function shotSubject(shot: VlogShot): SimSubject {
    if (shot.type === 'AROLL' || shot.type === 'MED') return 'person'
    return PERSON_HINT.test(shot.layers.mg) ? 'person' : 'land'
}

export function renderSnapshot(o: { size: string; angle: string; mode: SimSubject; w: number; h: number }): Promise<SnapshotResult> {
    const key = `${o.size}|${o.angle}|${o.mode}|${o.w}x${o.h}`
    const hit = cache.get(key)
    if (hit) return hit
    const job = chain.then(async () => {
        const sim = await import('./three/sim3d')
        if (!sim.webglAvailable()) throw new Error('WebGL unavailable')
        const { cam, face } = sim.camForShot(o.size, o.angle, o.mode)
        // 讓出主執行緒，避免一次產生多張時卡住畫面
        await new Promise(r => setTimeout(r, 16))
        return sim.snapshotFrame({ mode: o.mode, cam, face, w: o.w, h: o.h })
    })
    chain = job.catch(() => undefined)
    cache.set(key, job)
    job.catch(() => cache.delete(key))
    return job
}
