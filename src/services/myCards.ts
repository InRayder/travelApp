import { reactive } from 'vue'
import { getFirebase } from './firebase'
import { getCloudUser } from './cloudSync'
import { cleanCards, type MyCard } from '../utils/cards'

/**
 * 我的信用卡：登入後存在 users/{uid}.cards（只有本人能讀寫，旅伴看不到），沒登入就存在這台裝置。
 * 記帳只存卡片代號，旅伴看不到是哪張卡。
 */
export const myCards = reactive<{ uid: string; cards: MyCard[] }>({ uid: '', cards: readCache('') })

function cacheKey(uid: string) { return `easytrip.myCards.${uid || 'local'}` }
function readCache(uid: string): MyCard[] {
    try { return cleanCards(JSON.parse(localStorage.getItem(cacheKey(uid)) || '[]')) } catch { return [] }
}
const writeCache = (uid: string, cards: MyCard[]) => localStorage.setItem(cacheKey(uid), JSON.stringify(cards))

/** 登入狀態改變：先用這台裝置記得的 */
export function useCardsOf(uid: string) {
    myCards.uid = uid
    myCards.cards = readCache(uid)
}

/** 讀到雲端個人資料後呼叫。雲端從沒存過卡片時，把這台裝置上的帶過去 */
export async function applyCloudCards(uid: string, raw: unknown) {
    if (myCards.uid !== uid) return
    if (raw !== undefined) {
        myCards.cards = cleanCards(raw)
        writeCache(uid, myCards.cards)
        return
    }
    const local = myCards.cards.length ? myCards.cards : readCache('')
    if (!local.length) return
    await saveCards(local)
    localStorage.removeItem(cacheKey(''))
}

/** 先存這台裝置再存雲端；雲端失敗會丟錯，但這台裝置上的還在 */
export async function saveCards(list: MyCard[]) {
    const uid = myCards.uid
    const cards = cleanCards(list)
    myCards.cards = cards
    writeCache(uid, cards)
    if (!uid || getCloudUser()?.uid !== uid) return
    const { db } = await getFirebase()
    const { doc, setDoc, serverTimestamp, deleteField } = await import('firebase/firestore')
    // payment 是舊版的單一收款帳號，不清掉規則不會通過
    await setDoc(doc(db, 'users', uid), { cards, payment: deleteField(), updatedAt: serverTimestamp() }, { merge: true })
}

export const forgetCards = (uid: string) => localStorage.removeItem(cacheKey(uid))
