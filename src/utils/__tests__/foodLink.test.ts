import { describe, it, expect } from 'vitest'
import { foodLinkFor, foodLinkLabel, isJapanTrip, placeLink, searchNameOf, tabelogSearchUrl } from '../foodLink'

describe('餐廳連結', () => {
    it('判斷是不是去日本', () => {
        expect(isJapanTrip({ destId: 'jp' })).toBe(true)
        expect(isJapanTrip({ currency: 'JPY' })).toBe(true)
        expect(isJapanTrip({ place: '九州（福岡）, 日本（Japan）', currency: 'USD' })).toBe(true)
        expect(isJapanTrip({ destId: 'kr', country: '韓國', currency: 'KRW' })).toBe(false)
    })

    it('Tabelog 搜尋網址會編碼店名', () => {
        expect(tabelogSearchUrl('一蘭')).toBe('https://tabelog.com/rstLst/?vs=1&sw=%E4%B8%80%E8%98%AD')
        expect(tabelogSearchUrl('  ')).toBe('')
    })

    it('搜尋用的店名：先用原文店名，再用標題括號裡的原文', () => {
        expect(searchNameOf('一蘭拉麵', '一蘭 本社総本店')).toBe('一蘭 本社総本店')
        expect(searchNameOf('牛腸鍋（もつ鍋 やま中）')).toBe('もつ鍋 やま中')
        expect(searchNameOf('Afuri 拉麵 (AFURI)')).toBe('Afuri 拉麵')
    })

    it('日本不採用 AI 給的網址；其他國家用官網、不用 Tabelog', () => {
        expect(foodLinkFor({ japan: true, title: '一蘭', aiLink: 'https://ichiran.com/' })).toContain('tabelog.com/rstLst/?vs=1&sw=')
        expect(foodLinkFor({ japan: false, title: 'Din Tai Fung', aiLink: 'https://www.dintaifung.com.sg/' })).toBe('https://www.dintaifung.com.sg/')
        expect(foodLinkFor({ japan: false, title: 'X', aiLink: 'https://tabelog.com/kr/xxx' })).toBe('')
        expect(foodLinkFor({ japan: false, title: 'X' })).toBe('')
    })

    it('按鈕文字', () => {
        expect(foodLinkLabel('https://tabelog.com/rstLst/?vs=1&sw=a')).toBe('Tabelog')
        expect(foodLinkLabel('https://example.com')).toBe('官網')
    })

    it('行程一站的連結按鈕：餐廳、購物、其他', () => {
        expect(placeLink({ category: 'food', link: 'https://tabelog.com/rstLst/?vs=1&sw=a' })).toEqual({ label: 'Tabelog', icon: 'fa-solid fa-utensils' })
        expect(placeLink({ category: 'shop', link: 'https://example.com' })).toEqual({ label: '官網', icon: 'fa-solid fa-store' })
        expect(placeLink({ category: 'fun', link: 'https://example.com' })?.label).toBe('連結')
        expect(placeLink({ category: 'shop' })).toBeNull()
    })
})
