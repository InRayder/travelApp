import { describe, it, expect, beforeEach, vi } from 'vitest'
import { buildAiInviteLink, buildAiInviteMessage, captureAiInviteFromUrl, clearPendingAiInvite, pendingAiInvite } from '../aiInviteLink'

describe('AI 邀請連結', () => {
    beforeEach(() => { clearPendingAiInvite(); window.history.replaceState(null, '', '/') })

    it('網址帶邀請碼：記下來並從網址拿掉，保留其他參數', () => {
        window.history.replaceState(null, '', '/?ai=abcd-2345&x=1')
        captureAiInviteFromUrl()
        expect(pendingAiInvite.code).toBe('ABCD-2345')
        expect(window.location.search).toBe('?x=1')
        // 重新打開 App 仍記得（登入可能整頁導向）
        pendingAiInvite.code = ''
        captureAiInviteFromUrl()
        expect(pendingAiInvite.code).toBe('ABCD-2345')
    })

    it('格式不對的不記', () => {
        window.history.replaceState(null, '', '/?ai=<script>')
        captureAiInviteFromUrl()
        expect(pendingAiInvite.code).toBe('')
        expect(window.location.search).toBe('')
    })

    it('連結與分享文字', () => {
        const link = buildAiInviteLink('ABCD-2345', 'https://trip.example')
        expect(link).toBe('https://trip.example/?ai=ABCD-2345')
        const msg = buildAiInviteMessage('ABCD-2345', { link, dailyLimit: 30, expiresAt: '2027-01-31T00:00:00Z' })
        expect(msg).toContain(link)
        expect(msg).toContain('ABCD-2345')
        expect(msg).toContain('每天可以用 30 次')
        expect(msg).toContain('2027/01/31')
    })
})

describe('系統分享帶連結', () => {
    it('連結放在 url（AirDrop 用），文字裡不重複', async () => {
        const { shareText } = await import('../aiInviteLink')
        const share = vi.fn(async () => {})
        Object.defineProperty(navigator, 'share', { value: share, configurable: true })
        const r = await shareText('t', '第一行\nhttps://x/?ai=A\n最後', 'https://x/?ai=A')
        expect(r).toBe('shared')
        expect(share).toHaveBeenCalledWith({ title: 't', text: '第一行\n最後', url: 'https://x/?ai=A' })
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    })
})
