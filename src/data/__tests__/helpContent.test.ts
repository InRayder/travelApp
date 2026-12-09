import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pkg from '../../../package.json'
import { HELP_SECTIONS, HELP_REVIEWED_FOR, HELP_TAGS, allHelpFeatures, matchesHelp } from '../helpContent'

const majorMinor = (v: string) => v.split('.').slice(0, 2).map(Number)

describe('使用說明內容', () => {
    it('升版時要整份對過一次：HELP_REVIEWED_FOR 不能落後 package.json 的 major.minor', () => {
        const [pm, pn] = majorMinor(pkg.version)
        const [hm, hn] = majorMinor(HELP_REVIEWED_FOR)
        // 失敗代表版號升了但說明還沒檢查：對照 CHANGELOG 更新 src/data/helpContent.ts，再改 HELP_REVIEWED_FOR
        expect(hm > pm || (hm === pm && hn >= pn)).toBe(true)
    })

    it('每個頁面都有對應的說明章節', () => {
        const router = readFileSync(resolve(__dirname, '../../router/index.ts'), 'utf8')
        const paths = [...router.matchAll(/path:\s*'([^']+)'/g)].map(m => m[1]).filter(p => !p.includes(':') && p !== '/help')
        const covered = new Set(HELP_SECTIONS.map(s => s.route).filter(Boolean))
        expect(paths.length).toBeGreaterThan(5)
        for (const p of paths) expect(covered, `缺少 ${p} 的說明章節`).toContain(p)
    })

    it('id 不重複，每項都有入口與說明，標籤都有定義', () => {
        const features = allHelpFeatures()
        const ids = features.map(f => f.id)
        expect(new Set(ids).size).toBe(ids.length)
        expect(new Set(HELP_SECTIONS.map(s => s.id)).size).toBe(HELP_SECTIONS.length)
        for (const f of features) {
            expect(f.where.length, f.id).toBeGreaterThan(2)
            expect(f.what.length, f.id).toBeGreaterThan(10)
            for (const t of f.tags || []) expect(HELP_TAGS[t], `${f.id} 的標籤 ${t}`).toBeTruthy()
        }
    })

    it('標了「用到 AI」的一定寫出 AI 次數', () => {
        for (const f of allHelpFeatures().filter(f => f.tags?.includes('ai'))) expect(f.ai, f.id).toBeTruthy()
    })

    it('搜尋比對標題、注意事項與關鍵字，可用逗號同時找多個詞', () => {
        const byId = (id: string) => allHelpFeatures().find(f => f.id === id)!
        expect(matchesHelp(byId('settle'), '結算')).toBe(true)
        expect(matchesHelp(byId('install'), 'PWA')).toBe(true)
        expect(matchesHelp(byId('install'), 'pwa')).toBe(true)
        expect(matchesHelp(byId('diary'), '日記，照片')).toBe(true)
        expect(matchesHelp(byId('diary'), '日記，結算')).toBe(false)
        expect(matchesHelp(byId('diary'), '')).toBe(true)
    })
})
