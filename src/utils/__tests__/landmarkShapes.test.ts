import { describe, it, expect } from 'vitest'
import { cleanLandmarks, cleanShapes, fitShapes, LANDMARK_LIMITS } from '../landmarkShapes'

const rect = (x = 50, c = 1) => ({ t: 'rect', p: [x, 50, 20, 100], c })
const four = [rect(20), rect(50), rect(80), rect(110)]
const places = new Map([['福岡塔', 0], ['太宰府天滿宮', 4], ['小倉城', 3]])

describe('AI 景點圖形的檢查', () => {
    it('只留數字座標；不認得的形狀、夾帶文字的一律丟掉', () => {
        expect(cleanShapes('<svg onload=alert(1)>')).toEqual([])
        expect(cleanShapes([
            { t: 'script', p: [1, 2, 3, 4], c: 0 },
            { t: 'rect', p: ['<img src=x>', 2, 3, 4], c: 0 },
            { t: 'rect', p: [1, 2, 3], c: 0 },
            { t: 'poly', p: [1, 2, 3, 4], c: 0 },
            null,
            { t: 'rect', p: [10, 20, NaN, 5], c: 0 },
        ])).toEqual([])
        const [s] = cleanShapes([{ t: 'rect', p: [-5, 20, 9999, 5], c: 'url(x)', extra: '<b>' }])
        expect(s).toEqual({ t: 'rect', p: [0, 20, 200, 5], c: 7 })
    })

    it('形狀太多會截掉', () => {
        expect(cleanShapes(Array.from({ length: 500 }, () => rect()))).toHaveLength(LANDMARK_LIMITS.shapes)
    })

    it('放大到站滿框、底邊貼地', () => {
        const [a] = fitShapes([{ t: 'rect', p: [90, 20, 10, 20], c: 0 }])
        expect(a.p[1] + a.p[3]).toBeCloseTo(197, 0)
        expect(a.p[3]).toBeCloseTo(190, 0)
        expect(a.p[0] + a.p[2] / 2).toBeCloseTo(100, 0)
        expect(fitShapes([])).toEqual([])
    })

    it('只收行程上有的站，一天一個；天數照行程，不聽 AI 的', () => {
        const out = cleanLandmarks([
            { place: '東京鐵塔', shapes: four },
            { place: '福岡塔', day: 99, shapes: four },
            { place: '福岡塔', shapes: four },
            { place: '小倉城', shapes: four.slice(0, 2) },
            { place: '太宰府天滿宮', shapes: four },
        ], places)
        expect(out.map(l => [l.place, l.day])).toEqual([['福岡塔', 0], ['太宰府天滿宮', 4]])
        expect(cleanLandmarks({ a: 1 }, places)).toEqual([])
    })
})
