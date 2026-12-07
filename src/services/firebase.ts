/**
 * Firebase 初始化（登入與雲端同步）。
 *
 * 設定值來自 Vite 環境變數 VITE_FIREBASE_*（見 .env.example 與 docs/cloud-setup.md）。
 * 這些是公開的網頁設定值，不是密鑰；資料安全由 firestore.rules 把關。
 * 沒有設定時 isCloudConfigured 為 false，App 只用本機資料，行為跟以前一樣。
 *
 * Firebase SDK 用動態 import 載入，沒登入的人不會多下載這包程式。
 */
import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'

const env = import.meta.env

export const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
    appId: env.VITE_FIREBASE_APP_ID as string | undefined,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined
}

/**
 * 登入走 App 自己的網址（見 api/firebase-auth.js）的網域，用逗號分隔，例如 `travel-app.vercel.app`。
 * 在這些網址上，authDomain 改成目前網址，加到主畫面的 App 整頁導向登入後才回得來。
 * 每個網域都要在 Google Cloud 的 OAuth 用戶端加上 https://<網域>/__/auth/handler。
 */
const selfAuthHosts = String(env.VITE_FIREBASE_AUTH_SELF_HOSTS || '')
    .split(',').map(h => h.trim().toLowerCase()).filter(Boolean)

export function resolveAuthDomain(host = typeof window !== 'undefined' ? window.location.host : ''): string | undefined {
    if (host && selfAuthHosts.includes(host.toLowerCase())) return host
    return firebaseConfig.authDomain
}

export const isCloudConfigured = Boolean(
    firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId
)

export interface FirebaseServices {
    app: FirebaseApp
    auth: Auth
    db: Firestore
}

let servicesPromise: Promise<FirebaseServices> | null = null

export function getFirebase(): Promise<FirebaseServices> {
    if (!isCloudConfigured) return Promise.reject(new Error('Firebase 尚未設定'))
    if (!servicesPromise) {
        servicesPromise = (async () => {
            const [{ initializeApp }, authMod, fsMod] = await Promise.all([
                import('firebase/app'),
                import('firebase/auth'),
                import('firebase/firestore')
            ])
            const app = initializeApp({ ...firebaseConfig, authDomain: resolveAuthDomain() } as Record<string, string>)
            const auth = authMod.initializeAuth(app, {
                persistence: [authMod.indexedDBLocalPersistence, authMod.browserLocalPersistence],
                popupRedirectResolver: authMod.browserPopupRedirectResolver
            })
            let db: Firestore
            try {
                // 離線快取：沒網路時照樣能看、能改，連上後自動上傳；多個分頁共用同一份快取
                db = fsMod.initializeFirestore(app, {
                    localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() })
                })
            } catch (e) {
                console.warn('Firestore 離線快取無法啟用，改用記憶體快取', e)
                db = fsMod.getFirestore(app)
            }
            return { app, auth, db }
        })()
        servicesPromise.catch(() => { servicesPromise = null })
    }
    return servicesPromise
}
