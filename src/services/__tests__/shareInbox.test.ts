import { describe, it, expect } from 'vitest'
import { extractUrl, guessShareLocal, normalizeGuess, shoppingText, guideFromShare, sharedFromQuery, mediaTypeOf, sharePrompt } from '../shareInbox'

const c = (over: Partial<{ title: string; text: string; url: string; image: string }> = {}) => ({ title: '', text: '', url: '', image: '', ...over })

describe('分享進 App', () => {
    it('從文字裡抓網址、判斷來源', () => {
        expect(extractUrl(c({ text: '超好吃 https://www.instagram.com/p/abc 快去' }))).toBe('https://www.instagram.com/p/abc')
        expect(extractUrl(c({ url: ' https://a.com ' }))).toBe('https://a.com')
        expect(mediaTypeOf('https://youtu.be/x')).toBe('youtube')
        expect(mediaTypeOf('https://www.instagram.com/p/1')).toBe('instagram')
        expect(mediaTypeOf('https://tabelog.com/x')).toBe('web')
    })

    it('沒有 AI：商品網址或購物字眼猜購物清單，其他猜攻略', () => {
        expect(guessShareLocal(c({ url: 'https://item.rakuten.co.jp/shop/123', title: '博多通りもん 16入' })).kind).toBe('shopping')
        expect(guessShareLocal(c({ text: '福岡必買伴手禮 TOP10' })).kind).toBe('shopping')
        expect(guessShareLocal(c({ url: 'https://www.instagram.com/p/abc', text: '太宰府的梅枝餅' })).kind).toBe('guide')
        expect(guessShareLocal(c({ image: 'data:x', text: 'レシート' })).kind).toBe('expense')
        const g = guessShareLocal(c({ title: '博多通りもん https://a.com', url: 'https://www.amazon.co.jp/dp/X' }))
        expect(g.shopping[0].name).toBe('博多通りもん')
        expect(g.byAi).toBe(false)
    })

    it('整理 AI 回傳：不合法的種類退回本機判斷；沒有圖片不能選記帳、翻譯；商品最多 15 項', () => {
        const raw = { kind: 'expense', reason: '收據', place: { title: '一蘭', location: '福岡・中洲', desc: '拉麵', tags: ['拉麵'] }, shopping: Array.from({ length: 20 }, (_, i) => ({ name: `品${i}`, price: i ? 100 : -1, currency: 'jpy' })) }
        const g = normalizeGuess(raw, c({ text: '一蘭' }))
        expect(g.kind).toBe('guide')
        expect(g.shopping).toHaveLength(15)
        expect(g.shopping[0].price).toBeUndefined()
        expect(g.shopping[1].currency).toBe('JPY')
        expect(g.place.location).toBe('福岡・中洲')
        expect(normalizeGuess({ kind: 'menu' }, c({ image: 'data:x' })).kind).toBe('menu')
        expect(normalizeGuess({ kind: 'weird' }, c({ text: '必買' })).kind).toBe('shopping')
    })

    it('購物清單文字：名稱（店家・價格・備註）', () => {
        expect(shoppingText({ name: '博多通りもん', shop: '明月堂', price: 1200, currency: 'JPY' })).toBe('博多通りもん（明月堂・¥1,200）')
        expect(shoppingText({ name: '面膜', price: 300, currency: 'TWD', note: '保濕款' })).toBe('面膜（TWD 300・保濕款）')
        expect(shoppingText({ name: '眼藥水' })).toBe('眼藥水')
    })

    it('攻略卡帶入連結、來源與地點，狀態是想去', () => {
        const share = c({ text: '太宰府散步 https://youtu.be/abc' })
        const g = guideFromShare(share, normalizeGuess({ kind: 'guide', reason: '', place: { title: '太宰府', location: '福岡・太宰府', desc: '' }, shopping: [] }, share))
        expect(g.original_url).toBe('https://youtu.be/abc')
        expect(g.media_type).toBe('youtube')
        expect(g.location.name).toBe('福岡・太宰府')
        expect(g.status).toBe('want_to_go')
        expect(g.desc).toBe('太宰府散步')
    })

    it('GET 分享參數；提示詞含內容與目的地', () => {
        expect(sharedFromQuery({})).toBeNull()
        expect(sharedFromQuery({ text: 'hi' })).toEqual({ title: '', text: 'hi', url: '', image: '' })
        const p = sharePrompt(c({ title: 'T', url: 'https://a.com', image: 'data:x' }), { place: 'Fukuoka, Japan' })
        expect(p).toContain('Fukuoka, Japan')
        expect(p).toContain('附一張圖片')
        expect(p).toContain('https://a.com')
    })
})

import { splitShoppingText } from '../shareInbox'
describe('沒有 AI 時拆商品', () => {
    it('頓號、逗號、換行拆成多項，網址拿掉', () => {
        expect(splitShoppingText('博多通りもん、明太子仙貝、辛子明太子 https://x.com/a').map(s => s.name)).toEqual(['博多通りもん', '明太子仙貝', '辛子明太子'])
        expect(splitShoppingText('1. 眼藥水\n2. 面膜\n3. 合利他命').map(s => s.name)).toEqual(['眼藥水', '面膜', '合利他命'])
        expect(splitShoppingText('只有一樣東西')).toEqual([])
    })
    it('購物清單的本機猜測用拆出來的商品', () => {
        const g = guessShareLocal({ title: '福岡必買伴手禮', text: '博多通りもん、明太子仙貝', url: '', image: '' })
        expect(g.shopping.map(s => s.name)).toEqual(['博多通りもん', '明太子仙貝'])
    })
})

import { onlyLink, needsMoreFromUser } from '../shareInbox'
describe('IG 只給網址', () => {
    const ig = { title: '', text: 'https://www.instagram.com/p/abc/?igsh=xyz', url: '', image: '' }
    it('只有網址、讀不到貼文時要請使用者補', () => {
        expect(onlyLink(ig)).toBe(true)
        expect(needsMoreFromUser(ig, false)).toBe(true)
        expect(needsMoreFromUser({ ...ig, pageDescription: '一蘭 中洲店 好吃' }, false)).toBe(false)
        expect(needsMoreFromUser({ ...ig, text: ig.text + ' 一蘭中洲店超好吃必來' }, false)).toBe(false)
        expect(needsMoreFromUser({ ...ig, image: 'data:x' }, false)).toBe(false)
        expect(needsMoreFromUser({ ...ig, text: 'https://a.com/x' }, false)).toBe(false)
        expect(needsMoreFromUser({ ...ig, text: 'https://a.com/x' }, true)).toBe(true)
    })
    it('網頁標題、說明會放進提示詞，且要求看不出店名時留空', () => {
        const p = sharePrompt({ ...ig, pageTitle: 'Ichiran', pageDescription: '中洲 24 小時' }, { place: 'Fukuoka' })
        expect(p).toContain('網頁標題：Ichiran')
        expect(p).toContain('網頁說明：中洲 24 小時')
        expect(p).toContain('place.title 留空')
    })
})
