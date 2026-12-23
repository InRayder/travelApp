import { reactive, watch } from 'vue'
import type { PaymentAccount } from '../stores/types'
import { getFirebase } from './firebase'
import { getCloudUser, syncState } from './cloudSync'
import { useAuthStore } from '../stores/auth'
import { toAccountList, sameAccountList } from '../utils/payment'
import { applyCloudCards, forgetCards, useCardsOf } from './myCards'

/**
 * 個人收款帳號：登入的人在「設定 → 信用卡與收款帳號」填一次，存在 users/{uid}，
 * 並同步到自己加入的雲端行程的 members[uid].payments，讓旅伴結算時看得到。可以有多組（最多 5 組）。
 * 沒登入或沒綁定帳號的旅伴，仍在記帳頁的「收款帳號」由別人代填（settings.paymentAccounts）。
 */
export const payProfile = reactive<{ uid: string; accounts: PaymentAccount[]; loaded: boolean }>({
    uid: '', accounts: [], loaded: false
})

const cacheKey = (uid: string) => `easytrip.myPayment.${uid}`

/** 登入狀態改變時呼叫：先用快取，再讀雲端 */
export async function loadPayProfile(uid: string | null) {
    payProfile.uid = uid || ''
    payProfile.loaded = false
    payProfile.accounts = []
    useCardsOf(uid || '')
    if (!uid) return
    try { payProfile.accounts = toAccountList(JSON.parse(localStorage.getItem(cacheKey(uid)) || 'null')) } catch { /* 快取壞掉就略過 */ }
    try {
        const { db } = await getFirebase()
        const { doc, getDoc } = await import('firebase/firestore')
        const snap = await getDoc(doc(db, 'users', uid))
        if (payProfile.uid !== uid) return
        payProfile.accounts = toAccountList(snap.data()?.payments)
        localStorage.setItem(cacheKey(uid), JSON.stringify(payProfile.accounts))
        applyCloudCards(uid, snap.data()?.cards).catch(e => console.warn('[myCards] 信用卡同步到帳號失敗', e))
    } catch (e) {
        console.warn('[payProfile] 讀取個人收款帳號失敗', e)
    } finally {
        if (payProfile.uid === uid) payProfile.loaded = true
    }
}

/** 儲存自己的收款帳號（雲端個人資料） */
export async function saveMyPayments(list: PaymentAccount[]) {
    const user = getCloudUser()
    if (!user) throw new Error('請先登入')
    const clean = toAccountList(list)
    const { db } = await getFirebase()
    const { doc, setDoc, serverTimestamp, deleteField } = await import('firebase/firestore')
    // 只改收款帳號（同一份文件還有信用卡）；舊版的單一帳號 payment 一起清掉，規則才會通過
    await setDoc(doc(db, 'users', user.uid), { payments: clean, payment: deleteField(), updatedAt: serverTimestamp() }, { merge: true })
    payProfile.accounts = clean
    localStorage.setItem(cacheKey(user.uid), JSON.stringify(clean))
}

/** 把自己的收款帳號寫到某個雲端行程的成員資料（只改自己那筆的 payments） */
export async function publishMyPayments(tripId: string, list: PaymentAccount[]) {
    const user = getCloudUser()
    if (!user) return
    const clean = toAccountList(list)
    const { db } = await getFirebase()
    const { doc, updateDoc, deleteField } = await import('firebase/firestore')
    await updateDoc(doc(db, 'trips', tripId), { [`members.${user.uid}.payments`]: clean.length ? clean : deleteField() })
}

/** 刪除帳號時清掉個人資料 */
export async function deleteMyProfile(uid: string) {
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'users', uid))
    localStorage.removeItem(cacheKey(uid))
    forgetCards(uid)
}

const published = new Set<string>()

/**
 * App 啟動時呼叫一次：登入後讀個人收款帳號；開著的雲端行程裡自己那筆不一樣時自動更新。
 * 每個「行程＋內容」只嘗試一次，失敗（例如規則還沒部署）也不會一直重試。
 */
export async function installPayProfileSync() {
    const auth = useAuthStore()
    watch(() => auth.user?.uid || null, uid => { published.clear(); void loadPayProfile(uid) }, { immediate: true })
    watch(
        () => [payProfile.loaded, payProfile.accounts, syncState.tripId, syncState.members] as const,
        () => {
            const uid = auth.user?.uid
            const tripId = syncState.tripId
            if (!uid || !tripId || !payProfile.loaded) return
            const me = syncState.members.find(m => m.uid === uid)
            if (!me || sameAccountList(me.payments, payProfile.accounts)) return
            const key = `${tripId}:${JSON.stringify(toAccountList(payProfile.accounts))}`
            if (published.has(key)) return
            published.add(key)
            publishMyPayments(tripId, payProfile.accounts).catch(e => console.warn('[payProfile] 同步收款帳號到行程失敗', e))
        },
        { deep: true }
    )
}
