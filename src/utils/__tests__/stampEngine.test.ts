import { beforeAll, describe, it, expect, vi } from 'vitest'
import { inkAmount, inkWithFallback, MIN_INK, newStampMemo, runStampEngine, type StampInk, type StampLineOptions } from '../stampEngine'

/** 和 App 實際算的大小一樣 */
const N = 480
const OPT: StampLineOptions = { style: 'line', detail: .25, thick: .5, cut: true }

/** 藍天前面一座有窗戶的灰塔 */
function tower() {
    const data = new Uint8ClampedArray(N * N * 4)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const inside = Math.abs(x - 240) < 84 && y > 120
        const window = inside && Math.abs(x - 240) < 36 && y % 90 > 36
        data.set(window ? [30, 30, 40, 255] : inside ? [170, 150, 130, 255] : [120, 180, 235, 255], (y * N + x) * 4)
    }
    return { width: N, height: N, data }
}
const flat = () => ({ width: N, height: N, data: new Uint8ClampedArray(N * N * 4).fill(200) })
const at = (r: StampInk, x0: number, x1: number, y0: number, y1: number) => {
    let m = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m = Math.max(m, r.ink[y * r.w + x])
    return m
}

// 真實大小的運算一次約 1～2 秒，CI 較慢，時限放寬
describe('印章線條引擎', { timeout: 60000 }, () => {
    let line: StampInk
    beforeAll(() => { line = runStampEngine(tower(), OPT) }, 60000)

    it('描出塔的外輪廓，天空保持空白', () => {
        const r = line
        expect(at(r, 148, 166, 210, 390)).toBeGreaterThan(.5)
        expect(at(r, 15, 105, 15, 450)).toBeLessThan(.05)
        expect([...r.ink].every(v => v >= 0 && v <= 1)).toBe(true)
    })

    it('版畫留下暗部色塊，墨水比細線多', () => {
        const block = runStampEngine(tower(), { ...OPT, style: 'block' })
        expect(inkAmount(block)).toBeGreaterThan(inkAmount(line))
        expect(block.ink[240 + 245 * N]).toBeGreaterThan(.8)
    })

    it('接著用算過的步驟，結果和從頭算一樣；換照片會重算', () => {
        const memo = newStampMemo(), thick = { ...OPT, thick: .9 }
        runStampEngine(tower(), OPT, memo, 1)
        expect(runStampEngine(tower(), thick, memo, 1).ink).toEqual(runStampEngine(tower(), thick).ink)
        expect(inkAmount(runStampEngine(flat(), OPT, memo, 2))).toBeLessThan(MIN_INK)
    })

    it('整張同一個顏色：回報做不出來', async () => {
        const r = await inkWithFallback(async o => runStampEngine(flat(), o), OPT)
        expect(r.empty).toBe(true)
    })

    it('去天空後變空白，就改用不去天空的結果', async () => {
        const ink = (v: number): StampInk => ({ ink: new Float32Array(100).fill(v), w: 10, h: 10 })
        const run = vi.fn(async (o: StampLineOptions) => ink(o.cut ? 0 : .2))
        const r = await inkWithFallback(run, OPT)
        expect(r.empty).toBe(false)
        expect(inkAmount(r)).toBeCloseTo(.2)
        expect(run).toHaveBeenCalledTimes(2)
        // 線條夠的話只算一次
        const once = vi.fn(async () => ink(.3))
        await inkWithFallback(once, OPT)
        expect(once).toHaveBeenCalledTimes(1)
        expect(MIN_INK).toBeLessThan(.03)
    })
})
