import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...a: unknown[]) => proxyGenerate(...a) }
})
import { drawLandmarks, landmarkPlaces, landmarkPrompt, loadLandmarks, saveLandmarks } from '../landmarkAi'

const stop = (title: string, category = 'fun') => ({ id: title, title, category })
const recap = { days: [
    { index: 0, stops: [stop('福岡機場', 'flight'), stop('福岡塔')] },
    { index: 1, stops: [stop('福岡塔'), stop('小倉城'), stop('字'.repeat(80))] },
] } as any
const shapes = [20, 50, 80, 110].map(x => ({ t: 'rect', p: [x, 50, 20, 100], c: 1 }))
const reply = (v: unknown) => proxyGenerate.mockResolvedValue({ text: JSON.stringify(v) })

beforeEach(() => { proxyGenerate.mockReset(); localStorage.clear() })

describe('AI 畫景點', () => {
    it('只送會去玩的站名，去兩次算第一次', () => {
        expect([...landmarkPlaces(recap)]).toEqual([['福岡塔', 0], ['小倉城', 1]])
        const p = landmarkPrompt(landmarkPlaces(recap), '福岡')
        expect(p).toContain('Day 2：小倉城')
        expect(p).not.toContain('機場')
    })

    it('畫好檢查過才回傳；什麼都沒畫會說明', async () => {
        reply({ landmarks: [{ place: '小倉城', shapes }, { place: '別的地方', shapes }] })
        const got = await drawLandmarks(recap, '', { config: null })
        expect(got.map(l => [l.place, l.day])).toEqual([['小倉城', 1]])
        reply({ landmarks: [] })
        await expect(drawLandmarks(recap, '', { config: null })).rejects.toThrow('沒畫出來')
    })

    it('每趟分開存；行程刪掉的站、壞掉的資料不會出現', () => {
        saveLandmarks('t1', [{ place: '小倉城', day: 1, shapes: shapes as any }, { place: '福岡塔', day: 0, shapes: shapes as any }])
        expect(loadLandmarks('t1', recap)).toHaveLength(2)
        expect(loadLandmarks('t2', recap)).toEqual([])
        expect(loadLandmarks('t1', { days: [recap.days[0]] } as any).map(l => l.place)).toEqual(['福岡塔'])
        expect(loadLandmarks('t1', { days: [] } as any)).toEqual([])
        localStorage.setItem('easy_trip_landmarks_v1:t1', '{壞掉')
        expect(loadLandmarks('t1', recap)).toEqual([])
        saveLandmarks('t1', [])
        expect(localStorage.getItem('easy_trip_landmarks_v1:t1')).toBeNull()
    })
})
