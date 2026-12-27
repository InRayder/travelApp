import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { allHelpFeatures } from '../helpContent'
import { cropFor, HELP_SHOTS, SHOT_RATIO, WINDOW_RATIO, type ShotDevice } from '../helpShots'

const DIR = resolve(__dirname, '../../../public/help')
const DEVICES: ShotDevice[] = ['phone', 'desktop']

describe('使用說明的配圖', () => {
    it('每一項都還在說明裡，手機和電腦都有圖', () => {
        const ids = new Set(allHelpFeatures().map(f => f.id))
        for (const [id, guide] of Object.entries(HELP_SHOTS)) {
            expect(ids, `${id} 已經不在說明裡，配圖要一起拿掉`).toContain(id)
            for (const d of DEVICES) {
                expect(guide[d]?.length, `${id} 少了 ${d}`).toBeGreaterThan(0)
                for (const s of guide[d]) {
                    expect(existsSync(resolve(DIR, `${s.img}.webp`)), s.img).toBe(true)
                    const [x, y, w, h] = s.mark
                    expect(w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= 100.1 && y + h <= 100.1, `${s.img}：${s.text}`).toBe(true)
                }
            }
        }
    })

    it('沒有用不到的圖', () => {
        const used = new Set(Object.values(HELP_SHOTS).flatMap(g => DEVICES.flatMap(d => g[d].map(s => `${s.img}.webp`))))
        expect(readdirSync(DIR).filter(f => !used.has(f))).toEqual([])
    })

    it('小圖一定看得到整個圈起來的地方，也不會露出圖外面', () => {
        for (const guide of Object.values(HELP_SHOTS)) for (const d of DEVICES) for (const s of guide[d]) {
            const { zoom, left, top } = cropFor(s.mark, d), [x, y, w, h] = s.mark.map(v => v / 100), tall = zoom * SHOT_RATIO[d]
            expect(left + x * zoom, s.img).toBeGreaterThan(-0.001)
            expect(left + (x + w) * zoom, s.img).toBeLessThan(1.001)
            expect(top + y * tall, s.img).toBeGreaterThan(-0.001)
            expect(top + (y + h) * tall, s.img).toBeLessThan(WINDOW_RATIO + 0.001)
            if (tall >= WINDOW_RATIO) expect(top).toBeLessThanOrEqual(0)
        }
    })
})
