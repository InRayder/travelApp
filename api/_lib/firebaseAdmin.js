/**
 * 伺服器端 Firebase（Admin SDK）：驗證登入憑證、讀寫只有伺服器能碰的 AI 資料。
 *
 * 服務帳戶金鑰放在 Vercel 環境變數 FIREBASE_SERVICE_ACCOUNT（JSON 原文或 base64 皆可），
 * 不能用 VITE_ 開頭，否則會被打包進前端。
 */
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

function readServiceAccount() {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT || ''
    if (!raw) return null
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
    return JSON.parse(text)
}

export function getAdmin() {
    if (!getApps().length) {
        const account = readServiceAccount()
        if (account) {
            initializeApp({ credential: cert(account) })
        } else if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.GCLOUD_PROJECT) {
            // 本機模擬器測試（firestore-tests/ai.check.mjs），不需要服務帳戶
            initializeApp({ projectId: process.env.GCLOUD_PROJECT })
        } else {
            throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured')
        }
    }
    return { auth: getAuth(), db: getFirestore() }
}
