/**
 * 伺服器端 Firebase（Admin SDK）：讀寫只有伺服器能碰的 AI 資料，並驗證登入憑證。
 *
 * 服務帳戶金鑰放在 Vercel 環境變數 FIREBASE_SERVICE_ACCOUNT（JSON 原文或 base64 皆可），
 * 不能用 VITE_ 開頭，否則會被打包進前端。
 *
 * 不 import firebase-admin/auth：它依賴的 jwks-rsa 在 Vercel 上無法載入（見 verifyIdToken.js）。
 */
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { verifyFirebaseIdToken } from './verifyIdToken.js'

function readServiceAccount() {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT || ''
    if (!raw) return null
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
    return JSON.parse(text)
}

let projectId = ''
let emulator = false

export function getAdmin() {
    if (!getApps().length) {
        const account = readServiceAccount()
        if (account) {
            if (!account.project_id) throw new Error('service account missing project_id')
            initializeApp({ credential: cert(account) })
            projectId = account.project_id
            emulator = false
        } else if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.GCLOUD_PROJECT) {
            // 本機模擬器測試（firestore-tests/ai.check.mjs），不需要服務帳戶
            initializeApp({ projectId: process.env.GCLOUD_PROJECT })
            projectId = process.env.GCLOUD_PROJECT
            emulator = true
        } else {
            throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured')
        }
    }
    return {
        db: getFirestore(),
        projectId,
        verifyIdToken: (token) => verifyFirebaseIdToken(token, projectId, { emulator }),
    }
}
