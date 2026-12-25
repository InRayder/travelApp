import { describe, expect, it } from 'vitest'
import { photoUrl, webUrl } from '../discounts'
import { placeLink } from '../foodLink'

describe('可以點的網址', () => {
    it('一般網址可以點，只打網域會補 https', () => {
        expect(webUrl('https://a.com/x?y=1')).toBe('https://a.com/x?y=1')
        expect(webUrl('http://a.com/')).toBe('http://a.com/')
        expect(webUrl(' tabelog.com/fukuoka ')).toBe('https://tabelog.com/fukuoka')
    })
    it('其他協定和空的不給點', () => {
        for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'file:///x', '', undefined, '沒有網址']) expect(webUrl(bad), String(bad)).toBe('')
        expect(placeLink({ category: 'spot', link: 'javascript:alert(1)' })).toBeNull()
    })
    it('照片可以是雲端、這台裝置或 App 內附的', () => {
        for (const ok of ['https://a.com/a.jpg', 'blob:https://a.com/1', 'data:image/jpeg;base64,AA', '/example/a.jpg']) expect(photoUrl(ok)).toBe(ok)
        for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//evil.com/a']) expect(photoUrl(bad)).toBeUndefined()
    })
})
