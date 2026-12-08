import { describe, it, expect } from 'vitest'
import { verifyFirebaseIdToken } from '../verifyIdToken.js'

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const now = Math.floor(Date.now() / 1000)
const token = (claims) => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ aud: 'p1', iss: 'https://securetoken.google.com/p1', sub: 'u1', exp: now + 600, auth_time: now, ...claims })}.`

describe('verifyFirebaseIdToken（模擬器模式檢查欄位）', () => {
    it('正確的憑證回傳 uid', async () => {
        await expect(verifyFirebaseIdToken(token({ email: 'a@b.c' }), 'p1', { emulator: true })).resolves.toMatchObject({ uid: 'u1', email: 'a@b.c' })
    })
    it('專案不符、發行者不符、沒有 sub、過期都拒絕', async () => {
        await expect(verifyFirebaseIdToken(token({ aud: 'other' }), 'p1', { emulator: true })).rejects.toThrow()
        await expect(verifyFirebaseIdToken(token({ iss: 'https://evil' }), 'p1', { emulator: true })).rejects.toThrow()
        await expect(verifyFirebaseIdToken(token({ sub: '' }), 'p1', { emulator: true })).rejects.toThrow()
        await expect(verifyFirebaseIdToken(token({ exp: now - 10 }), 'p1', { emulator: true })).rejects.toThrow()
    })
    it('正式模式不接受沒有簽章的憑證', async () => {
        await expect(verifyFirebaseIdToken(token({}), 'p1')).rejects.toThrow()
    })
})
