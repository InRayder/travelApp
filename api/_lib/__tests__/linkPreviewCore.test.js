import { describe, it, expect } from 'vitest'
import { checkUrl, parseMeta, decodeEntities, looksLikeLoginWall, youtubeOembedUrl } from '../linkPreviewCore.js'

describe('連結預覽（伺服器）', () => {
    it('只接受一般網址，擋掉 IP、localhost、內部網域、其他協定與埠', () => {
        expect(checkUrl('https://www.instagram.com/p/abc/?igsh=x')?.hostname).toBe('www.instagram.com')
        for (const bad of ['http://127.0.0.1/', 'http://169.254.169.254/latest', 'http://[::1]/', 'http://localhost:3000', 'https://foo.internal/', 'file:///etc/passwd', 'ftp://a.com', 'https://a.com:8443/', 'https://user:pw@a.com', 'http://intranet/', 'not a url']) {
            expect(checkUrl(bad), bad).toBeNull()
        }
    })
    it('讀 og 標題、說明、圖片，解開 HTML 字元', () => {
        const html = `<html><head><title>備用標題</title>
          <meta property="og:title" content="一蘭 中洲店 &amp; 拉麵" />
          <meta content="福岡・中洲 24 小時&#x2764;" property="og:description">
          <meta property="og:site_name" content='Tabelog'>
          <meta property="og:image" content="http://insecure.example/a.jpg"></head>`
        expect(parseMeta(html)).toEqual({ title: '一蘭 中洲店 & 拉麵', description: '福岡・中洲 24 小時❤', siteName: 'Tabelog', image: '' })
        expect(parseMeta('<title> 只有 title </title>').title).toBe('只有 title')
        expect(decodeEntities('&quot;a&quot; &#39;b&#39; &nbsp;')).toBe('"a" \'b\'  ')
    })
    it('IG 沒拿到說明當成要登入；YouTube 用 oEmbed', () => {
        const ig = new URL('https://www.instagram.com/p/abc/')
        expect(looksLikeLoginWall(ig, { title: 'Instagram', description: '' })).toBe(true)
        expect(looksLikeLoginWall(ig, { title: 'x', description: 'caption' })).toBe(false)
        expect(looksLikeLoginWall(new URL('https://a.com'), { title: '', description: '' })).toBe(false)
        expect(youtubeOembedUrl(new URL('https://youtu.be/abc'))).toContain('youtube.com/oembed')
        expect(youtubeOembedUrl(new URL('https://a.com'))).toBe('')
    })
})
