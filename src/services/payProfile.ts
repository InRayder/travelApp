import { reactive } from 'vue'
import type { PaymentAccount } from '../stores/types'
import { getFirebase } from './firebase'
import { getCloudUser } from './cloudSync'
import { cleanPayment, samePayment } from '../utils/payment'
export { cleanPayment, samePayment } from '../utils/payment'

/**
 * 個人收款帳號：登入的人在「設定 → 帳號」填一次，存在 users/{uid}，
 * 並同步到自己加入的雲端行程的 members[uid].payment，讓旅伴結算時看得到。
 * 沒登入或沒綁定帳號的旅伴，仍在記帳頁的「收款帳號」由別人代填（settings.paymentAccounts）。
 */
export const payProfile = reactive<{ uid: string; account: PaymentAccount | null; loaded: boolean }>({
    uid: '', account: null, loaded: false
})

const cacheKey = (uid: string) => `easytrip.myPayment.${uid}`

/** 登入狀態改變時呼叫：先用快取，再讀雲端 */
export async function loadPayProfile(uid: string | null) {
    payProfile.uid = uid || ''
    payProfile.loaded = false
    payProfile.account = null
    if (!uid) return
    try { payProfile.account = cleanPayment(JSON.parse(localStorage.getItem(cacheKey(uid)) || 'null')) } catch { /* 快取壞掉就略過 */ }
    try {
        const { db } = await getFirebase()
        const { doc, getDoc } = await import('firebase/firestore')
        const snap = await getDoc(doc(db, 'users', uid))
        if (payProfile.uid !== uid) return
        payProfile.account = cleanPayment(snap.data()?.payment)
        localStorage.setItem(cacheKey(uid), JSON.stringify(payProfile.account))
    } catch (e) {
        console.warn('[payProfile] 讀取個人收款帳號失敗', e)
    } finally {
        if (payProfile.uid === uid) payProfile.loaded = true
    }
}

/** 儲存自己的收款帳號（雲端個人資料） */
export async function saveMyPayment(acc: PaymentAccount | null) {
    const user = getCloudUser()
    if (!user) throw new Error('請先登入')
    const clean = cleanPayment(acc)
    const { db } = await getFirebase()
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
    await setDoc(doc(db, 'users', user.uid), { payment: clean, updatedAt: serverTimestamp() }, { merge: true })
    payProfile.account = clean
    localStorage.setItem(cacheKey(user.uid), JSON.stringify(clean))
}

/** 把自己的收款帳號寫到某個雲端行程的成員資料（只改自己那筆的 payment） */
export async function publishMyPayment(tripId: string, acc: PaymentAccount | null) {
    const user = getCloudUser()
    if (!user) return
    const clean = cleanPayment(acc)
    const { db } = await getFirebase()
    const { doc, updateDoc, deleteField } = await import('firebase/firestore')
    await updateDoc(doc(db, 'trips', tripId), { [`members.${user.uid}.payment`]: clean ? clean : deleteField() })
}

/** 刪除帳號時清掉個人資料 */
export async function deleteMyProfile(uid: string) {
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'users', uid))
    localStorage.removeItem(cacheKey(uid))
}

const published = new Set<string>()

/**
 * App 啟動時呼叫一次：登入後讀個人收款帳號；開著的雲端行程裡自己那筆不一樣時自動更新。
 * 每個「行程＋內容」只嘗試一次，失敗（例如規則還沒部署）也不會一直重試。
 */
export async function installPayProfileSync() {
    const { watch } = await import('vue')
    const { useAuthStore } = await import('../stores/auth')
    const { syncState } = await import('./cloudSync')
    const auth = useAuthStore()
    watch(() => auth.user?.uid || null, uid => { published.clear(); void loadPayProfile(uid) }, { immediate: true })
    watch(
        () => [payProfile.loaded, payProfile.account, syncState.tripId, syncState.members] as const,
        () => {
            const uid = auth.user?.uid
            const tripId = syncState.tripId
            if (!uid || !tripId || !payProfile.loaded) return
            const me = syncState.members.find(m => m.uid === uid)
            if (!me || samePayment(me.payment, payProfile.account)) return
            const key = `${tripId}:${JSON.stringify(cleanPayment(payProfile.account))}`
            if (published.has(key)) return
            published.add(key)
            publishMyPayment(tripId, payProfile.account).catch(e => console.warn('[payProfile] 同步收款帳號到行程失敗', e))
        },
        { deep: true }
    )
}
