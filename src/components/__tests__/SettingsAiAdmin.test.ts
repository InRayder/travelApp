import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const future = new Date(Date.now() + 7 * 86400000).toISOString()
const past = new Date(Date.now() - 86400000).toISOString()
vi.mock('../../services/aiProxy', () => ({
    aiAdmin: {
        listInvites: async () => ({ invites: [
            { code: 'AAAA-1111', label: '可用', uses: 1, maxUses: 5, dailyLimit: null, revoked: false, expiresAt: future, createdAt: null },
            { code: 'BBBB-2222', label: '作廢', uses: 0, maxUses: 0, dailyLimit: null, revoked: true, expiresAt: null, createdAt: null },
            { code: 'CCCC-3333', label: '用完', uses: 3, maxUses: 3, dailyLimit: null, revoked: false, expiresAt: null, createdAt: null },
            { code: 'DDDD-4444', label: '過期', uses: 0, maxUses: 0, dailyLimit: null, revoked: false, expiresAt: past, createdAt: null },
        ] }),
        listUsers: async () => ({ users: [
            { uid: 'u1', email: 'a@x', name: '小美', code: 'AAAA-1111', dailyLimit: null, revoked: false, usedToday: 2, grantedAt: null },
            { uid: 'u2', email: 'b@x', name: '阿凱', code: 'AAAA-1111', dailyLimit: null, revoked: true, usedToday: 0, grantedAt: null },
        ], total: 2, totalLimit: 500, perUserLimit: 50 }),
    },
}))

import SettingsAiAdmin from '../settings/SettingsAiAdmin.vue'

describe('邀請碼管理', () => {
    it('作廢、用完、過期的邀請碼與停用的人預設收合', async () => {
        const w = mount(SettingsAiAdmin, { global: { stubs: { 'font-awesome-icon': true } } })
        await flushPromises()
        const text = () => w.text()
        expect(text()).toContain('AAAA-1111')
        expect(text()).not.toContain('BBBB-2222')
        expect(text()).toContain('已失效的邀請碼（3）')
        expect(text()).toContain('小美')
        expect(text()).not.toContain('阿凱')
        expect(text()).toContain('已停用（1）')
        await w.get('[data-test=ai-invites-inactive-toggle]').trigger('click')
        await w.get('[data-test=ai-users-revoked-toggle]').trigger('click')
        expect(text()).toContain('已作廢')
        expect(text()).toContain('已用完')
        expect(text()).toContain('已過期')
        expect(text()).toContain('阿凱')
    })
})

describe('邀請碼 QR Code', () => {
    it('按 QR 按鈕顯示含自動開通連結的 QR Code', async () => {
        const w = mount(SettingsAiAdmin, { global: { stubs: { 'font-awesome-icon': true } } })
        await flushPromises()
        await w.get('[data-test="ai-invite-qr-AAAA-1111"]').trigger('click')
        await flushPromises()
        await new Promise(r => setTimeout(r, 50))
        const img = w.get('[data-test=ai-invite-qr] img')
        expect(img.attributes('src')).toMatch(/^data:image\/svg\+xml/)
    })
})
