import { describe, it, expect } from 'vitest'
import { isTabelogSearch, pickHit, queryOf } from '../tabelogLookup'

const ichiran = [
    { url: 'https://tabelog.com/fukuoka/A4001/A400102/40000130/', name: '一蘭 本社総本店', area: '[福岡] 中洲川端駅 180m / ラーメン' },
    { url: 'https://tabelog.com/tokyo/A1311/A131101/13005552/', name: '一蘭 アトレ上野山下口店', area: '[東京] 京成上野駅 207m / ラーメン' },
]

describe('Tabelog 店家頁查詢', () => {
    it('只有搜尋連結才需要換', () => {
        expect(isTabelogSearch('https://tabelog.com/rstLst/?vs=1&sw=a')).toBe(true)
        expect(isTabelogSearch('https://tabelog.com/fukuoka/A4001/A400102/40000130/')).toBe(false)
        expect(isTabelogSearch('https://ichiran.com/')).toBe(false)
    })

    it('搜尋字從連結取回（新舊參數都認得），沒有就從標題推', () => {
        expect(queryOf({ title: 'x', link: 'https://tabelog.com/rstLst/?vs=1&sw=%E4%B8%80%E8%98%AD' })).toBe('一蘭')
        expect(queryOf({ title: 'x', link: 'https://tabelog.com/rstLst/?sk=%E4%B8%80%E8%98%AD' })).toBe('一蘭')
        expect(queryOf({ title: '牛腸鍋（もつ鍋 やま中）', link: '' })).toBe('もつ鍋 やま中')
    })

    it('店名完全一樣就用那家', () => {
        expect(pickHit('一蘭 本社総本店', ichiran)?.url).toBe(ichiran[0].url)
    })

    it('連鎖店有好幾家：用地區提示挑，沒有線索就不猜', () => {
        expect(pickHit('一蘭', ichiran, ['福岡'])?.url).toBe(ichiran[0].url)
        expect(pickHit('一蘭', ichiran, ['上野'])?.url).toBe(ichiran[1].url)
        expect(pickHit('一蘭', ichiran, ['大阪'])).toBeNull()
    })

    it('店名對不上（搜到別家）就不換', () => {
        expect(pickHit('やま中', [{ url: 'https://tabelog.com/tokyo/A1301/A130103/13308191/', name: '鉄板焼 雅 銀座', area: '[東京]' }])).toBeNull()
        expect(pickHit('一蘭', [])).toBeNull()
    })
})
