import { describe, it, expect } from 'vitest'
import { isTabelogShopUrl, parseResults, searchUrl } from '../tabelogCore.js'

const html = `
<div class="list-rst">
  <a class="list-rst__rst-name-target cpy-rst-name" href="https://tabelog.com/fukuoka/A4001/A400102/40000130/" target="_blank">一蘭 本社総本店</a>
  <span class="list-rst__area-genre cpy-area-genre"> [福岡] 中洲川端駅 180m / ラーメン</span>
  <a href="https://tabelog.com/fukuoka/A4001/A400102/40000130/"><img alt="一蘭 本社総本店"></a>
  <a href="https://tabelog.com/fukuoka/A4001/A400102/40000130/dtlrvwlst/">1390人</a>
</div>
<div class="list-rst">
  <a class="list-rst__rst-name-target" href="https://tabelog.com/tokyo/A1311/A131101/13005552/">一蘭 アトレ上野山下口店</a>
  <span class="list-rst__area-genre"> [東京] 京成上野駅 207m / ラーメン</span>
</div>`

describe('Tabelog 查詢（伺服器）', () => {
    it('搜尋網址用店名參數 sw', () => {
        expect(searchUrl(' 一蘭 ')).toBe('https://tabelog.com/rstLst/?vs=1&sw=%E4%B8%80%E8%98%AD')
    })
    it('店家頁網址格式', () => {
        expect(isTabelogShopUrl('https://tabelog.com/fukuoka/A4001/A400102/40000130/')).toBe(true)
        expect(isTabelogShopUrl('https://tabelog.com/fukuoka/A4001/A400102/40000130/dtlrvwlst/')).toBe(false)
        expect(isTabelogShopUrl('https://tabelog.com/rstLst/?sw=a')).toBe(false)
    })
    it('挑出每家店一次：網址、店名、地區；略過圖片和口碑連結', () => {
        expect(parseResults(html)).toEqual([
            { url: 'https://tabelog.com/fukuoka/A4001/A400102/40000130/', name: '一蘭 本社総本店', area: '[福岡] 中洲川端駅 180m / ラーメン' },
            { url: 'https://tabelog.com/tokyo/A1311/A131101/13005552/', name: '一蘭 アトレ上野山下口店', area: '[東京] 京成上野駅 207m / ラーメン' },
        ])
    })
    it('沒有結果就是空陣列', () => {
        expect(parseResults('<html>該当するお店は見つかりませんでした</html>')).toEqual([])
    })
})
