import { defineStore } from 'pinia'
import { getFirebase, isCloudConfigured } from '../services/firebase'
import {
    clearSyncRecords, localOnlyTrips, refreshCloudTrips, setCloudUser, syncActiveTrip, type CloudUser
} from '../services/cloudSync'
import { useTripListStore } from './tripList'
import { useTripStore } from './trip'

/** 使用者看過「要不要上傳本機行程」的提示後就不再自動跳出（每個帳號記一次） */
const MIGRATION_PROMPTED_KEY = 'easy_trip_migration_prompted_v1'

interface AuthState {
    configured: boolean
    ready: boolean
    busy: boolean
    user: CloudUser | null
    error: string
    isMigrationOpen: boolean
}

function friendlyError(e: any): string {
    const code: string = e?.code || ''
    if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) return ''
    if (code.includes('network-request-failed')) return '網路連線失敗，請稍後再試'
    if (code.includes('unauthorized-domain')) return '這個網址還沒加到 Firebase 的授權網域'
    if (code.includes('operation-not-allowed')) return 'Firebase 尚未開啟這個登入方式'
    return e?.message || '登入失敗'
}

export const useAuthStore = defineStore('auth', {
    state: (): AuthState => ({
        configured: isCloudConfigured,
        ready: !isCloudConfigured,
        busy: false,
        user: null,
        error: '',
        isMigrationOpen: false
    }),
    getters: {
        isSignedIn: (s) => !!s.user
    },
    actions: {
        /** App 啟動時呼叫一次：恢復登入狀態、處理重新導向登入的結果 */
        async init() {
            if (!this.configured) return
            try {
                const { auth } = await getFirebase()
                const { onAuthStateChanged, getRedirectResult } = await import('firebase/auth')
                getRedirectResult(auth).catch(e => { this.error = friendlyError(e) })
                onAuthStateChanged(auth, (fbUser) => {
                    const user: CloudUser | null = fbUser ? {
                        uid: fbUser.uid,
                        name: fbUser.displayName || fbUser.email || '旅伴',
                        photoURL: fbUser.photoURL || '',
                        provider: fbUser.providerData[0]?.providerId || 'google.com'
                    } : null
                    void this.handleUser(user)
                })
            } catch (e) {
                console.error('Firebase 初始化失敗', e)
                this.error = '雲端服務初始化失敗'
                this.ready = true
            }
        },
        async handleUser(user: CloudUser | null) {
            const wasSignedIn = !!this.user
            this.user = user
            setCloudUser(user)
            this.ready = true
            if (!user) {
                if (wasSignedIn) this.cleanupAfterSignOut()
                return
            }
            try {
                await refreshCloudTrips()
                // 作用中的雲端行程可能剛被移除，清單換過後重新載入
                const list = useTripListStore()
                const store = useTripStore()
                if (store.id !== list.activeTripId) store.loadData(list.activeTripId)
                await syncActiveTrip()
            } catch (e) {
                console.error('讀取雲端行程失敗', e)
            }
            const promptedFor = localStorage.getItem(MIGRATION_PROMPTED_KEY)
            if (promptedFor !== user.uid && localOnlyTrips().length > 0) {
                this.isMigrationOpen = true
                localStorage.setItem(MIGRATION_PROMPTED_KEY, user.uid)
            }
        },
        async signInWithGoogle() {
            if (!this.configured || this.busy) return
            this.busy = true
            this.error = ''
            try {
                const { auth } = await getFirebase()
                const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import('firebase/auth')
                const provider = new GoogleAuthProvider()
                provider.setCustomParameters({ prompt: 'select_account' })
                // 加到主畫面的 PWA（尤其 iOS）不能開彈出視窗，改用整頁導向
                const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone
                if (standalone) {
                    await signInWithRedirect(auth, provider)
                    return
                }
                try {
                    await signInWithPopup(auth, provider)
                } catch (e: any) {
                    if (String(e?.code).includes('popup-blocked') || String(e?.code).includes('operation-not-supported')) {
                        await signInWithRedirect(auth, provider)
                    } else {
                        throw e
                    }
                }
            } catch (e) {
                this.error = friendlyError(e)
            } finally {
                this.busy = false
            }
        },
        async signOut() {
            if (!this.configured) return
            const { auth } = await getFirebase()
            const { signOut } = await import('firebase/auth')
            await signOut(auth)
        },
        /** 登出後只留本機行程；雲端資料不受影響，下次登入會再下載 */
        cleanupAfterSignOut() {
            const list = useTripListStore()
            const store = useTripStore()
            list.removeCloudTrips()
            clearSyncRecords()
            store.loadData(list.activeTripId)
        }
    }
})
