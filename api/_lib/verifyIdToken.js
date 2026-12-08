/**
 * 驗證 Firebase 登入憑證（ID token），不經過 firebase-admin/auth。
 *
 * 為什麼自己驗：firebase-admin/auth 依賴 jwks-rsa，它用 require() 載入只有 ES Module 版本的 jose，
 * Vercel 的執行環境不支援，函式一載入就當掉。這裡直接用 jose 照 Firebase 官方規則驗：
 * RS256 簽章（Google 公開金鑰）、aud＝專案 id、iss＝https://securetoken.google.com/<專案 id>、
 * 未過期、sub 不為空、auth_time 不在未來。
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 */
import { createRemoteJWKSet, decodeJwt, jwtVerify } from 'jose'

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
let jwks = null

function checkClaims(payload, projectId) {
    if (payload.aud !== projectId) throw new Error('aud mismatch')
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('iss mismatch')
    if (!payload.sub || typeof payload.sub !== 'string') throw new Error('missing sub')
    const now = Math.floor(Date.now() / 1000)
    if (typeof payload.auth_time === 'number' && payload.auth_time > now + 300) throw new Error('auth_time in future')
    return { ...payload, uid: payload.sub }
}

export async function verifyFirebaseIdToken(token, projectId, { emulator = false } = {}) {
    if (!projectId) throw new Error('missing project id')
    if (emulator) {
        // Auth 模擬器發的憑證沒有簽章，只在本機測試（沒有服務帳戶、有設定模擬器）時使用
        const payload = decodeJwt(token)
        if (typeof payload.exp === 'number' && payload.exp < Date.now() / 1000) throw new Error('expired')
        return checkClaims(payload, projectId)
    }
    jwks ||= createRemoteJWKSet(new URL(JWKS_URL))
    const { payload } = await jwtVerify(token, jwks, {
        algorithms: ['RS256'],
        audience: projectId,
        issuer: `https://securetoken.google.com/${projectId}`,
    })
    return checkClaims(payload, projectId)
}
