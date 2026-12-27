import { describe, expect, it } from 'vitest'
import { cutInk, flatten, inkHit, inkOf, inkPoints, inkShapes, itemShapes, looped, neaten, pullShape, simplify, type InkStyle, type Pt } from '../journalInk'
import { alignBoxes, fromRuler, gridOf, halfBox, onRuler, rulerSpot, snapAngle, snapBox } from '../journalSnap'
import { shapesBody } from '../journalDraw'

const line = (n = 21, y = 100): Pt[] => Array.from({ length: n }, (_, i) => [100 + i * 10, y])
const pen: InkStyle = { color: '#000', size: 8 }
const one = (n = 21) => Array(n).fill(1)
const xs = (l: Pt[]) => [Math.min(...l.map(p => p[0])), Math.max(...l.map(p => p[0]))]

describe('橡皮擦', () => {
    it('擦中間：剩下兩段，位置不動，切口剛好在圓圈邊', () => {
        const i = inkOf(line(), one(), pen), got = cutInk(i, [200, 100], 10)!
        expect(got).toHaveLength(2)
        // 半徑 10 加上線的一半 4
        const [a, b] = got.map(g => xs(inkPoints(g)))
        expect(a[0]).toBeCloseTo(100, 0); expect(a[1]).toBeCloseTo(186, 0)
        expect(b[0]).toBeCloseTo(214, 0); expect(b[1]).toBeCloseTo(300, 0)
        expect(new Set(got.map(g => g.id)).size).toBe(2)
    })
    it('擦頭尾剩一段；沒碰到是 null；全部擦掉是空的', () => {
        const i = inkOf(line(), one(), pen)
        expect(cutInk(i, [100, 100], 10)).toHaveLength(1)
        expect(cutInk(i, [200, 130], 10)).toBeNull()
        expect(cutInk(inkOf([[5, 5]], [1], pen), [5, 5], 10)).toEqual([])
        expect(cutInk(i, [200, 100], 300)).toEqual([])
    })
    it('點很少的長直線，圓圈在兩點中間也切得到', () => {
        const i = inkOf([[100, 100], [300, 100]], [1, 1], pen, true)
        expect(cutInk(i, [200, 100], 10)).toHaveLength(2)
    })
    it('轉過、縮放、拉長過的筆跡，擦完還在原來的地方', () => {
        const i = { ...inkOf(line(), one(), pen), r: 90, s: 2, w: 432 }
        const before = inkPoints(i), got = cutInk(i, [i.x, i.y], 10)!, after = got.flatMap(inkPoints)
        expect(got).toHaveLength(2)
        expect(got[0].w).toBeUndefined()
        const Y = (l: Pt[]) => [Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[1]))]
        expect(Y(after)[0]).toBeCloseTo(Y(before)[0], 0)
        expect(Y(after)[1]).toBeCloseTo(Y(before)[1], 0)
    })
    it('粗細和花樣跟著留下來', () => {
        const w = line().map((_, i) => .5 + i / 20), i = inkOf(line(), w, { ...pen, b: 'fountain' }), got = cutInk(i, [200, 100], 5)!
        for (const g of got) expect(g.ws).toHaveLength(flatten(g.d).p.length)
        expect(got[0].ws!.slice(-1)[0]).toBeLessThan(got[1].ws![0])
        const d = cutInk(inkOf(line(), one(), { ...pen, b: 'rainbow' }), [200, 100], 5)!
        expect(d[0].o).toBeUndefined()
        expect(d[1].o).toBeCloseTo(109, 0)
    })
    it('整筆：碰到線的邊就算', () => {
        const i = inkOf(line(), one(), pen)
        expect(inkHit(i, [200, 113], 10)).toBe(true)
        expect(inkHit(i, [200, 115], 10)).toBe(false)
    })
})

describe('變成方形之後的花樣', () => {
    const box: Pt[] = [[0, 0], [300, 0], [300, 300], [0, 300], [0, 0]]
    it('腳印沿著每一邊走，不會看到轉角後面去', () => {
        const i = inkOf(box, one(), { ...pen, b: 'trail', pat: 'foot' }, true), d = (itemShapes(i)[0] as { d: string }).d
        // 每個腳印的第一筆是腳跟到中間腳趾，就是走的方向
        const toes = d.split('M').slice(1).filter((_, n) => n % 4 === 0).map(l => l.match(/-?\d+(\.\d+)?/g)!.map(Number))
        const side = (n: number) => toes.map(([x, y, u, v]) => [Math.round(Math.atan2(v - y, u - x) * 180 / Math.PI), x, y]).filter(([a]) => Math.abs(Math.abs(a) - n) < 2)
        expect(toes.length).toBeGreaterThan(20)
        expect(side(0).length + side(90).length + side(180).length).toBe(toes.length)
        expect(side(0).every(([, , y]) => y < -100)).toBe(true) // 上面那一邊往右走
        expect(side(180).every(([, , y]) => y > 100)).toBe(true) // 下面那一邊往左走
    })
    it('彩虹筆在直線上也會漸漸變色', () => {
        const colors = new Set(itemShapes(inkOf([[0, 0], [200, 0]], one(), { ...pen, b: 'rainbow' }, true)).map(s => (s as { stroke?: string }).stroke))
        expect(colors.size).toBeGreaterThan(20)
    })
})

describe('停住變成圖形', () => {
    const wob = (p: Pt, i: number): Pt => [p[0] + Math.sin(i * 1.7) * 2, p[1] + Math.cos(i * 2.3) * 2]
    const poly = (c: Pt[]) => c.slice(0, -1).flatMap((a, k) => Array.from({ length: 20 }, (_, i): Pt => [a[0] + (c[k + 1][0] - a[0]) * i / 20, a[1] + (c[k + 1][1] - a[1]) * i / 20])).map(wob)
    it('差一點水平的線變水平', () => {
        const n = neaten(line().map(([x, y], i) => wob([x, y + i * .6], i)))!
        expect(n.kind).toBe('line')
        expect(n.p[0][1]).toBeCloseTo(n.p[1][1], 5)
    })
    it.each([
        ['circle', Array.from({ length: 60 }, (_, i): Pt => wob([200 + 80 * Math.cos(i * .105), 200 + 80 * Math.sin(i * .105)], i))],
        ['ellipse', Array.from({ length: 60 }, (_, i): Pt => wob([200 + 120 * Math.cos(i * .105), 200 + 60 * Math.sin(i * .105)], i))],
        ['rect', poly([[100, 100], [320, 100], [320, 200], [100, 200], [100, 100]])],
        ['rect', poly([[210, 100], [320, 100], [320, 200], [100, 200], [100, 100], [208, 100]])],
        ['square', poly([[100, 100], [220, 100], [220, 220], [100, 220], [100, 100]])],
        ['triangle', poly([[200, 100], [300, 260], [100, 260], [200, 100]])],
        ['quad', poly([[200, 90], [300, 200], [200, 310], [100, 200], [200, 90]])],
    ] as [string, Pt[]][])('%s', (kind, p) => expect(neaten(p)?.kind).toBe(kind))
    it('隨手畫、有點彎的線也會變直', () => expect(neaten(line().map(([x, y], i) => [x, y + Math.sin(i / 20 * Math.PI) * 32]))?.kind).toBe('line'))
    it('變成圖形後繼續拉：中心不動，往外變大；圓還是圓', () => {
        const box = neaten(poly([[100, 100], [320, 100], [320, 200], [100, 200], [100, 100]]))!, b = pullShape(box, [310, 195], [360, 175])
        const size = (p: Pt[]) => { const [x0, x1] = xs(p), [y0, y1] = xs(p.map(([x, y]) => [y, x])); return [x0, y0, x1 - x0, y1 - y0] }
        const a = size(box.p), c = size(b.p)
        expect(c[0] + c[2] / 2).toBeCloseTo(a[0] + a[2] / 2); expect(c[1] + c[3] / 2).toBeCloseTo(a[1] + a[3] / 2)
        expect(c[2]).toBeCloseTo(a[2] + 100); expect(c[3]).toBeCloseTo(a[3] - 40)
        const round = size(pullShape({ kind: 'circle', p: [[0, 50], [50, 0], [100, 50], [50, 100]] }, [100, 50], [140, 50]).p)
        expect([round[2], round[3]].map(Math.round)).toEqual([180, 180])
        // 拉過頭到中心也不會消失
        expect(size(pullShape(box, [400, 250], [210, 150]).p)[2]).toBeCloseTo(12)
    })
    it('寫字、塗色不會被改掉', () => {
        expect(neaten(Array.from({ length: 80 }, (_, i): Pt => [100 + i * 3, 200 + Math.sin(i / 5) * 40]))).toBeNull()
        expect(neaten(Array.from({ length: 200 }, (_, i): Pt => [200 + 60 * Math.cos(i * .2), 200 + 60 * Math.sin(i * .2)]))).toBeNull()
        expect(neaten([[1, 1], [4, 4]])).toBeNull()
    })
})

describe('筆', () => {
    it('存的都是中心線，舊版 App 也畫得出來', () => {
        for (const b of ['fountain', 'pencil', 'dash', 'rainbow', 'outline', 'trail'] as const) {
            const i = inkOf(line(), one(), { ...pen, b })
            expect(i.d).toMatch(/^M[-\d. LQ]+$/)
            const svg = shapesBody(itemShapes(i))
            expect(svg).toContain('<path')
            expect(svg).not.toMatch(/NaN|undefined|Infinity/)
        }
    })
    it('圖案每隔一段一個；擦過之後接著排，不會重來', () => {
        const at = (o: number) => shapesBody(inkShapes({ color: '#000', size: 5, b: 'trail', pat: 'star', d: 'M0 0L240 0', o })).split('M').length - 1
        expect(at(0)).toBe(11)
        expect(at(1)).toBe(10)
    })
    it('簡化：直線只留頭尾，粗細有變的點留著', () => {
        expect(simplify({ p: line(), w: null }, .3).p).toHaveLength(2)
        expect(simplify({ p: line(), w: line().map((_, i) => (i === 10 ? 2 : 1)) }, .3, 8).p.length).toBeGreaterThan(2)
    })
    it('套索：筆跡大半在裡面才算，鎖住的不選', () => {
        const i = inkOf(line(), one(), pen), loop: Pt[] = [[90, 80], [250, 80], [250, 120], [90, 120]]
        expect(looped(i, loop)).toBe(true)
        expect(looped(i, loop.map(([x, y]) => [x - 80, y]))).toBe(false)
        expect(looped({ ...i, lk: true }, loop)).toBe(false)
    })
})

describe('對齊', () => {
    const box = { x: 355, y: 300, hw: 50, hh: 20 }, on = { guides: true, grid: null, tol: 8 }
    it('靠近紙的中間會吸過去，並畫出參考線', () => {
        expect(snapBox(box, [], on)).toEqual({ x: 360, y: 300, gx: 360, gy: null })
        expect(snapBox(box, [], { ...on, guides: false })).toMatchObject({ x: 355, gx: null })
    })
    it('對齊別的東西的邊', () => expect(snapBox({ ...box, x: 155 }, [{ x: 200, y: 700, hw: 100, hh: 50 }], on)).toMatchObject({ x: 150, gx: 100 }))
    it('格點：左上角落在點上；橫線紙是底坐在線上', () => {
        expect(snapBox({ x: 158, y: 212, hw: 50, hh: 20 }, [], { guides: false, grid: gridOf('dot'), tol: 8 })).toMatchObject({ x: 155, y: 215 })
        const q = snapBox({ x: 158, y: 212, hw: 50, hh: 20 }, [], { guides: false, grid: gridOf('line'), tol: 8 })
        expect([q.x, q.y + 20]).toEqual([158, 239])
    })
    it('角度靠近 45 的倍數就吸過去', () => expect([snapAngle(88), snapAngle(-46.5), snapAngle(20)]).toEqual([90, -45, 20]))
    it('轉 90 度寬高對調', () => { const [w, h] = halfBox(100, 40, 90); expect(w).toBeCloseTo(20); expect(h).toBeCloseTo(50) })
    it('一起靠左', () => expect(alignBoxes([box, { ...box, x: 100, hw: 10 }], 'left').map(b => b.x - b.hw)).toEqual([90, 90]))
    it('尺：轉過也算得出離邊多遠', () => {
        const r = { x: 300, y: 300, a: 30 }, p = fromRuler(r, [120, 50])
        expect(onRuler(r, p).map(v => Math.round(v))).toEqual([120, 50])
        expect(rulerSpot(r, p)).toBe(1)
        expect(rulerSpot(r, fromRuler(r, [0, -50]))).toBe(-1)
        expect(rulerSpot(r, [300, 300])).toBe('body')
        expect(rulerSpot(r, fromRuler(r, [0, 90]))).toBeNull()
    })
})
