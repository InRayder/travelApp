/**
 * Tabelog 店家頁查詢：用店名搜尋（/rstLst/?vs=1&sw=店名），從結果頁挑出店家頁網址。
 * AI 自己給的 Tabelog 網址常是編的，所以改由伺服器實際去搜一次，拿到真的店家頁。
 */
import { decodeEntities } from './linkPreviewCore.js'

export const TABELOG_UA = 'Mozilla/5.0 (compatible; EasyTrip/1.0; +https://github.com/InRayder/travelApp)'
export const MAX_RESULTS = 8

/** 店家頁網址：https://tabelog.com/<縣>/A1234/A123456/12345678/ */
const SHOP_URL = /https:\/\/tabelog\.com\/[a-z]+\/A\d{4}\/A\d{6}\/\d{8}\//

export function isTabelogShopUrl(u) {
    return new RegExp(`^${SHOP_URL.source}$`).test(String(u || ''))
}

export function searchUrl(q) {
    return `https://tabelog.com/rstLst/?vs=1&sw=${encodeURIComponent(String(q || '').trim())}`
}

const stripTags = s => decodeEntities(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

/**
 * 從搜尋結果頁挑出店家：每個店家頁網址第一次出現、而且連結文字不是空的（店名），
 * 後面最近的「[福岡] 中洲川端駅 180m / ラーメン」當作地區。
 */
export function parseResults(html) {
    const out = []
    const seen = new Set()
    const re = new RegExp(`<a\\b[^>]*href="(${SHOP_URL.source})"[^>]*>([\\s\\S]*?)</a>`, 'g')
    let m
    while ((m = re.exec(html)) && out.length < MAX_RESULTS) {
        const url = m[1]
        const name = stripTags(m[2])
        if (!name || seen.has(url)) continue
        seen.add(url)
        const tail = html.slice(re.lastIndex, re.lastIndex + 2000)
        const area = /\[([^\]<]{1,12})\]([^<]{0,80})/.exec(tail)
        out.push({ url, name: name.slice(0, 80), area: area ? stripTags(`[${area[1]}]${area[2]}`).slice(0, 80) : '' })
    }
    return out
}
