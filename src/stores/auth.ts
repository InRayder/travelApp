import { defineStore } from 'pinia'
import { getFirebase, isCloudConfigured } from '../services/firebase'
import {
    clearSyncRecords, deleteAllOwnedCloudTrips, localOnlyTrips, setCloudUser, syncActiveTrip, watchCloudTrips, type CloudUser
} from '../services/cloudSync'
import { useTripListStore } from './tripList'
import { useTripStore } from './trip'
import { useNotificationStore } from './notification'
import { forgetMyAi, refreshAiAccess } from '../services/aiProxy'
import { leaveAllSharedTrips } from '../services/members'
import { forgetMyPush } from '../services/pushReminders'
import { offerOriginal } from '../services/offlineTrip'
import { deleteMyProfile } from '../services/payProfile'
import { deleteMyPassport } from '../services/passport'
import { deleteMyActual } from '../services/actual'
import { deleteMyRefunds } from '../services/refunds'
import { forgetMyLists } from '../services/myLists'
import { deleteMyTickets } from '../services/tickets'
import { deleteMyShots } from '../services/arrive'
import { deleteMyParked } from '../services/parked'
import { deleteMyCollection } from '../services/collection'
import { backupJournals, claimJournals, deleteMyJournals } from '../services/journal'
import { deleteMyPages } from '../services/myPages'
import { deleteMyLinks } from '../services/pageLinks'
import { deleteMyTripLinks } from '../services/tripLinks'
import { deleteMyTogether } from '../services/pageTogether'
import { deleteMyStamps } from '../services/stampBox'
import { forgetCalendarLinks, revokeAllFeeds } from '../services/calendarFeed'
import { forgetWallpaperLink, revokeWallpaper } from '../services/wallpaperFeed'
import { forgetLine, unlinkLine } from '../services/lineLink'
import { forgetConnector, revokeAllConnections } from '../services/connectorLink'
import { forgetPending } from '../services/orders'
import { clearRouteCache } from '../services/routing'

/** 使用者看過「要不要上傳本機行程」的提示後就不再自動跳出（每個帳號記一次） */
const MIGRATION_PROMPTED_KEY = 'easy_trip_migration_prompted_v1'
/** 這台裝置是否已經自動打開過雲端行程（每個帳號一次） */
const CLOUD_OPENED_KEY = 'easy_trip_cloud_opened_v1'

/** 登入後多久內刪帳號不用再確認身分（Firebase 的限制約 5 分鐘，留一點餘裕） */
const REAUTH_WINDOW_MS = 4 * 60 * 1000

interface AuthState {
    configured: boolean
    ready: boolean
    busy: boolean
    user: CloudUser | null
    error: string
    isMigrationOpen: boolean
    /** 雲端上已經有我的行程（決定上傳視窗預設要不要全勾） */
    hasCloudTrips: boolean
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
        isMigrationOpen: false,
        hasCloudTrips: false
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
            void refreshAiAccess(!!user)
            if (!user) {
                if (wasSignedIn) this.cleanupAfterSignOut()
                return
            }
            const firstTimeHere = localStorage.getItem(MIGRATION_PROMPTED_KEY) !== user.uid
            const cloudNotOpenedYet = localStorage.getItem(CLOUD_OPENED_KEY) !== user.uid
            const list = useTripListStore()
            const store = useTripStore()
            try {
                const cloudTrips = await watchCloudTrips()
                void claimJournals(cloudTrips.map(t => t.id), user.uid)
                    .then(() => backupJournals(user.uid, cloudTrips.map(t => t.id)))
                    .catch(e => console.warn('[journal] 舊手札沒有歸到帳號，下次再試', e))
                // 這台裝置第一次登入、雲端上已經有行程（例如在另一台電腦上傳過）：
                // 直接打開最近更新的雲端行程，不要停在這台裝置的範例或本機行程
                if (cloudNotOpenedYet && cloudTrips.length > 0 && !list.activeTrip?.cloud) {
                    const latest = [...cloudTrips].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0]
                    list.setActiveTrip(latest.id)
                    useNotificationStore().add(`已開啟雲端行程「${latest.title}」，其他行程在「我的行程」切換`, 'success')
                }
                // 作用中的雲端行程可能剛被移除，或剛切換過，清單換過後重新載入
                if (cloudTrips.length > 0) localStorage.setItem(CLOUD_OPENED_KEY, user.uid)
                if (store.id !== list.activeTripId) store.loadData(list.activeTripId)
                await syncActiveTrip()
                this.hasCloudTrips = cloudTrips.length > 0
            } catch (e) {
                console.error('讀取雲端行程失敗', e)
            }
            // 從 Claude 的授權頁登入：一下子就要回去，下次打開 App 再問要不要上傳
            if (new URLSearchParams(location.search).has('client_id')) return
            // 手上有邀請的離線版：先問要不要加入原本那趟
            await offerOriginal()
            if (firstTimeHere && localOnlyTrips().length > 0) {
                this.isMigrationOpen = true
            }
            localStorage.setItem(MIGRATION_PROMPTED_KEY, user.uid)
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
            clearRouteCache()
        },
        /** 刪除帳號前是否需要再選一次 Google 帳號（Firebase 規定最近幾分鐘內登入過才能刪） */
        async needsReauthForDelete(): Promise<boolean> {
            try {
                const { auth } = await getFirebase()
                const t = Date.parse(auth.currentUser?.metadata.lastSignInTime || '')
                return !(Date.now() - t < REAUTH_WINDOW_MS)
            } catch {
                return true
            }
        },
        /**
         * 刪除帳號：先確認最近登入過（太久沒登入會要求再選一次 Google 帳號），
         * 再刪掉自己擁有的所有雲端行程與旅行護照，最後刪除 Firebase 帳號。這台裝置的本機行程保留。
         * eraseShared：連我在別人行程裡寫的日記、照片、投票、留言也刪掉；false 就留給旅伴。
         * 成功回傳 true；使用者取消或失敗時回傳 false，錯誤訊息放在 error。
         */
        async deleteAccount(eraseShared = true): Promise<boolean> {
            if (!this.configured || !this.user || this.busy) return false
            this.busy = true
            this.error = ''
            try {
                const { auth } = await getFirebase()
                const fbUser = auth.currentUser
                if (!fbUser) throw new Error('請先登入')
                const { GoogleAuthProvider, reauthenticateWithPopup } = await import('firebase/auth')
                // Firebase 規定刪帳號前要「最近登入過」，先處理好再刪資料，避免資料刪了帳號卻刪不掉
                const signedInAt = Date.parse(fbUser.metadata.lastSignInTime || '')
                if (!(Date.now() - signedInAt < REAUTH_WINDOW_MS)) {
                    try {
                        const provider = new GoogleAuthProvider()
                        provider.setCustomParameters({ prompt: 'select_account' })
                        await reauthenticateWithPopup(fbUser, provider)
                    } catch (e: any) {
                        const code = String(e?.code || '')
                        if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) return false
                        if (code.includes('user-mismatch')) throw new Error('請選擇目前登入的同一個 Google 帳號')
                        if (code.includes('popup-blocked') || code.includes('operation-not-supported')) {
                            throw new Error('無法開啟登入視窗。請先登出再重新登入，然後馬上刪除帳號')
                        }
                        throw e
                    }
                }
                // 伺服器上的 AI 開通紀錄（有 email）和推播。放最前面：刪不掉就停在這裡，其他資料都還在，可以再試
                await forgetMyAi()
                await forgetMyPush()
                // 先退出別人分享給我的行程，再刪掉我擁有的行程（含分享給別人的）
                await leaveAllSharedTrips(eraseShared)
                await deleteAllOwnedCloudTrips()
                // 個人資料清不掉（例如規則還沒更新）不擋刪除帳號
                await deleteMyProfile(fbUser.uid).catch(e => console.warn('[auth] 刪除個人資料失敗', e))
                await deleteMyPassport(fbUser.uid).catch(e => console.warn('[auth] 刪除旅行護照失敗', e))
                await deleteMyActual(fbUser.uid).catch(e => console.warn('[auth] 刪除實際旅程失敗', e))
                await forgetMyLists(fbUser.uid).catch(e => console.warn('[auth] 刪除我的清單失敗', e))
                await deleteMyRefunds(fbUser.uid).catch(e => console.warn('[auth] 刪除退稅進度失敗', e))
                await deleteMyTickets(fbUser.uid).catch(e => console.warn('[auth] 刪除票券失敗', e))
                await deleteMyShots(fbUser.uid).catch(e => console.warn('[auth] 刪除抵達的照片失敗', e))
                await deleteMyParked(fbUser.uid).catch(e => console.warn('[auth] 刪除放東西的位置失敗', e))
                await deleteMyCollection(fbUser.uid).catch(e => console.warn('[auth] 刪除圖鑑失敗', e))
                await deleteMyJournals(fbUser.uid).catch(e => console.warn('[auth] 刪除手札失敗', e))
                await deleteMyPages(fbUser.uid).catch(e => console.warn('[auth] 刪除我的頁面失敗', e))
                await deleteMyTogether(fbUser.uid).catch(e => console.warn('[auth] 刪除一起記的暫存失敗', e))
                await deleteMyLinks(fbUser.uid).catch(e => console.warn('[auth] 收回頁面連結失敗', e))
                await deleteMyTripLinks(fbUser.uid).catch(e => console.warn('[auth] 收回行程連結失敗', e))
                await deleteMyStamps(fbUser.uid).catch(e => console.warn('[auth] 刪除印章失敗', e))
                await revokeAllFeeds().catch(e => console.warn('[auth] 中斷行事曆網址失敗', e))
                await revokeWallpaper().catch(e => console.warn('[auth] 中斷桌布網址失敗', e))
                await unlinkLine().catch(e => console.warn('[auth] 中斷 LINE 失敗', e))
                await revokeAllConnections().catch(e => console.warn('[auth] 中斷聊天 App 失敗', e))
                await fbUser.delete()
                clearRouteCache()
                localStorage.removeItem(MIGRATION_PROMPTED_KEY)
                localStorage.removeItem(CLOUD_OPENED_KEY)
                return true
            } catch (e: any) {
                const code = String(e?.code || '')
                this.error = code.includes('requires-recent-login')
                    ? '需要重新登入才能刪除帳號，請登出後重新登入再試一次'
                    : '刪除帳號失敗：' + friendlyError(e)
                // 刪到一半失敗時，把雲端清單監聽接回來
                void watchCloudTrips().catch(() => {})
                return false
            } finally {
                this.busy = false
            }
        },
        /** 登出後只留本機行程；雲端資料不受影響，下次登入會再下載 */
        cleanupAfterSignOut() {
            const list = useTripListStore()
            const store = useTripStore()
            list.removeCloudTrips()
            clearSyncRecords()
            forgetCalendarLinks()
            forgetWallpaperLink()
            forgetLine()
            forgetConnector()
            forgetPending()
            store.loadData(list.activeTripId)
        }
    }
})
