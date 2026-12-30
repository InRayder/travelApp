import { describe, expect, it } from 'vitest'
import pkg from '../../../package.json'
import lock from '../../../package-lock.json'
import changelog from '../../../CHANGELOG.md?raw'

const headings = [...changelog.matchAll(/^## \[([^\]]+)\](.*)$/gm)].map(m => ({ version: m[1], rest: m[2] }))

describe('版號和 CHANGELOG（規則見 CLAUDE.md）', () => {
    it('每個功能都有版號，不放 Unreleased', () => {
        expect(headings.filter(h => !/^\d+\.\d+\.\d+$/.test(h.version))).toEqual([])
    })

    it('最上面那一版就是 package.json 的版號，有寫日期', () => {
        expect(headings[0].version).toBe(pkg.version)
        expect(headings[0].rest).toMatch(/^ - \d{4}-\d{2}-\d{2}$/)
        expect(lock.version).toBe(pkg.version)
        expect(lock.packages[''].version).toBe(pkg.version)
    })

    it('沒有重複的版號', () => {
        const all = headings.map(h => h.version)
        expect(all.filter((v, i) => all.indexOf(v) !== i)).toEqual([])
    })
})
