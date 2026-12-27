import { describe, expect, it } from 'vitest'
import { merge3, same } from '../mergeShared'

const item = (id: string, price?: number) => ({ id, ...(price ? { price } : {}) })

describe('一起記的合併', () => {
    it('改不同筆都留下，同一格留我的', () => {
        const base = { items: [item('a', 1), item('b', 2)] }
        expect(merge3(base, { items: [item('a', 9), item('b', 2)] }, { items: [item('a', 1), item('b', 8)] })).toEqual({ items: [item('a', 9), item('b', 8)] })
        expect(merge3(base, { items: [item('a', 9), item('b', 2)] }, { items: [item('a', 7), item('b', 2)] })).toEqual({ items: [item('a', 9), item('b', 2)] })
    })
    it('各自新增都留下，順序不亂跳；兩邊結果一樣多', () => {
        const base = [item('a')], mine = [item('m'), item('a'), item('n')], theirs = [item('t'), item('a')]
        expect(merge3(base, mine, theirs)).toEqual([item('m'), item('t'), item('a'), item('n')])
        expect((merge3(base, theirs, mine) as unknown[]).length).toBe(4)
    })
    it('刪掉的不會跑回來；別人剛改過的不會被刪掉', () => {
        expect(merge3([item('a', 1), item('b')], [item('b')], [item('a', 1), item('b'), item('c')])).toEqual([item('b'), item('c')])
        expect(merge3([item('a', 1)], [], [item('a', 2)])).toEqual([item('a', 2)])
        expect(merge3([item('a', 1)], [item('a', 2)], [])).toEqual([item('a', 2)])
    })
    it('勾選清單：各自勾的、取消的都算', () => {
        expect(merge3({ t: ['x', 'y'] }, { t: ['y', 'm'] }, { t: ['x', 'y', 'n'] })).toEqual({ t: ['y', 'm', 'n'] })
    })
    it('第一次（沒有 base）合起來；沒有 id 的清單留我的', () => {
        expect(merge3(undefined, { a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 })
        expect(merge3(undefined, null, { b: 2 })).toEqual({ b: 2 })
        expect(merge3([{ n: 1 }], [{ n: 2 }], [{ n: 3 }])).toEqual([{ n: 2 }])
    })
    it('巢狀的 id 也合；__proto__ 不會動到原型', () => {
        const p = (...prices: unknown[]) => [{ id: '眼藥水', prices }]
        expect(merge3(p(), p(item('A店', 1)), p(item('B店', 2)))).toEqual(p(item('A店', 1), item('B店', 2)))
        const out = merge3({}, JSON.parse('{"__proto__":{"x":1},"a":1}'), { b: 1 }) as { x?: number }
        expect(out.x).toBeUndefined()
        expect(Object.getPrototypeOf(out)).toBe(Object.prototype)
    })
    it('欄位順序不同也算一樣', () => { expect(same({ a: 1, b: [1] }, { b: [1], a: 1 })).toBe(true); expect(same({ a: 1 }, { b: 1 })).toBe(false) })
})
