/**
 * 旅程回顧的 AI 文字存哪裡：
 *   雲端行程：trips/{tripId}/recap/main（所有旅伴共用；任何成員都能第一次建立，之後只有能編輯的人能改）
 *   本機行程：這台裝置的 localStorage
 * 範例行程第一次打開時放一份示範文字（data/exampleRecap.ts），不用花 AI 次數。
 */
import { reactive } from 'vue'
import { getFirebase } from './firebase'
import { useTripListStore } from '../stores/tripList'
import { getCloudUser } from './cloudSync'
import { EXAMPLE_RECAP_TEXT } from '../data/exampleRecap'
import { RECAP_LIMITS, type RecapText } from './recapAi'

const LOCAL_KEY = 'easy_trip_recap_v1:'
const LOCAL_USER = 'me'

export const recapText = reactive({
    tripId: '',
    cloud: false,
    /** 雲端第一次讀到之前是 false（避免還沒讀到就以為沒有、又用一次 AI） */
    loaded: false,
    data: null as RecapText | null,
})

let unsub: (() => void) | null = null

function isText(v: any): v is RecapText {
    return v && typeof v === 'object' && typeof v.title === 'string' && typeof v.summary === 'string' && Array.isArray(v.days) && Array.isArray(v.awards)
}

function loadLocal(tripId: string) {
    try {
        const stored = localStorage.getItem(LOCAL_KEY + tripId)
        if (stored === null && useTripListStore().isPristineExample(tripId)) {
            recapText.data = { ...EXAMPLE_RECAP_TEXT, days: [...EXAMPLE_RECAP_TEXT.days], awards: EXAMPLE_RECAP_TEXT.awards.map(a => ({ ...a })) }
        } else {
            const raw = JSON.parse(stored || 'null')
            recapText.data = isText(raw) ? raw : null
        }
    } catch {
        recapText.data = null
    }
    recapText.loaded = true
}

async function watchCloud(tripId: string) {
    const { db } = await getFirebase()
    const { doc, onSnapshot } = await import('firebase/firestore')
    if (recapText.tripId !== tripId) return
    unsub = onSnapshot(doc(db, 'trips', tripId, 'recap', 'main'), snap => {
        const v = snap.data()
        recapText.data = isText(v) ? v : null
        recapText.loaded = true
    }, e => {
        console.warn('回顧文字讀取失敗', e)
        recapText.loaded = true
    })
}

/** 回顧頁打開時接上；回傳停止的函式 */
export function watchRecapText(tripId: string, cloud: boolean): () => void {
    unsub?.()
    unsub = null
    recapText.tripId = tripId
    recapText.cloud = cloud
    recapText.loaded = false
    recapText.data = null
    if (cloud) watchCloud(tripId).catch(e => { console.warn(e); recapText.loaded = true })
    else loadLocal(tripId)
    return () => { unsub?.(); unsub = null }
}

/** 存之前再限制一次長度（使用者手動改的也一樣） */
export function clampRecapText(t: Omit<RecapText, 'updatedAt' | 'updatedBy'>): Omit<RecapText, 'updatedAt' | 'updatedBy'> {
    const L = RECAP_LIMITS
    return {
        title: t.title.trim().slice(0, L.title),
        summary: t.summary.trim().slice(0, L.summary),
        days: t.days.slice(0, L.days).map(s => (s || '').trim().slice(0, L.day)),
        awards: t.awards.slice(0, L.awards)
            .map(a => ({ name: a.name.trim().slice(0, 40), award: a.award.trim().slice(0, L.award), reason: a.reason.trim().slice(0, L.reason) }))
            .filter(a => a.name && a.award),
        edited: !!t.edited,
    }
}

/**
 * 存回顧文字。onlyIfMissing：AI 自動產生時用，雲端已經有人先存了就不蓋掉（回傳 false）。
 */
export async function saveRecapText(t: Omit<RecapText, 'updatedAt' | 'updatedBy'>, opts: { onlyIfMissing?: boolean } = {}): Promise<boolean> {
    const data: RecapText = {
        ...clampRecapText(t),
        updatedAt: new Date().toISOString(),
        updatedBy: recapText.cloud ? getCloudUser()?.uid || '' : LOCAL_USER,
    }
    if (!recapText.cloud) {
        if (opts.onlyIfMissing && recapText.data) return false
        localStorage.setItem(LOCAL_KEY + recapText.tripId, JSON.stringify(data))
        recapText.data = data
        return true
    }
    const { db } = await getFirebase()
    const { doc, runTransaction } = await import('firebase/firestore')
    const ref = doc(db, 'trips', recapText.tripId, 'recap', 'main')
    return runTransaction(db, async tx => {
        if (opts.onlyIfMissing && (await tx.get(ref)).exists()) return false
        tx.set(ref, data)
        return true
    })
}
