/**
 * 旅行護照的存取：
 * - 雲端行程的護照頁存在自己帳號底下 users/{uid}/passport/{tripId}（只有本人能讀寫，見 firestore.rules）
 * - 本機行程的存在這台裝置（localStorage）
 * - 打開已經結束的行程（回顧頁、或回國後打開 App）就自動寫一份，內容沒變不重寫
 * - 護照頁的「整理過去的行程」一次補齊以前的行程（只能整理這台裝置上有資料的行程）
 * 範例行程不算進護照。
 */
import { computed, reactive, watch } from 'vue'
import { getFirebase } from './firebase'
import { syncState } from './cloudSync'
import { diary, type DiaryEntry } from './diary'
import { skippedOfTrip } from './actual'
import { useTripStore } from '../stores/trip'
import { useTripListStore, getTripStorageKey } from '../stores/tripList'
import { useAuthStore } from '../stores/auth'
import { useActiveRecap } from '../composables/useActiveRecap'
import { normalizeSavedTrip } from '../stores/tripCore/migrations'
import { createDefaultCategories, createDefaultCurrencies } from '../stores/tripCore/defaults'
import { buildRecap } from '../utils/recap'
import { guessDestination } from '../utils/guessDestination'
import { tripPhase } from '../utils/today'
import { buildPassportEntry, passportFingerprint, type PassportEntry } from '../utils/passport'

const LOCAL_KEY = 'easy_trip_passport_v1'
const DIARY_KEY = 'easy_trip_diary_v1:'

export const passport = reactive({
    uid: '',
    /** 雲端（自己帳號底下）的護照頁：行程 id → 資料 */
    cloud: {} as Record<string, PassportEntry>,
    /** 這台裝置上的（本機行程） */
    local: {} as Record<string, PassportEntry>,
    cloudLoaded: false,
})

/** 全部的護照頁；本機行程上傳後換了 id，同一趟（同標題同日期）只留雲端那份 */
export const passportEntries = computed<Record<string, PassportEntry>>(() => {
    const out: Record<string, PassportEntry> = { ...passport.cloud }
    const seen = new Set(Object.values(passport.cloud).map(e => `${e.start}|${e.title}`))
    Object.entries(passport.local).forEach(([id, e]) => { if (!seen.has(`${e.start}|${e.title}`) && !out[id]) out[id] = e })
    return out
})

function loadLocal() {
    try {
        const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}')
        passport.local = raw && typeof raw === 'object' ? raw : {}
    } catch {
        passport.local = {}
    }
}
const saveLocal = () => localStorage.setItem(LOCAL_KEY, JSON.stringify(passport.local))

let unsub: (() => void) | null = null
async function watchCloud(uid: string) {
    const { db } = await getFirebase()
    const { collection, onSnapshot } = await import('firebase/firestore')
    if (passport.uid !== uid) return
    unsub = onSnapshot(collection(db, 'users', uid, 'passport'), snap => {
        const out: Record<string, PassportEntry> = {}
        snap.docs.forEach(d => { out[d.id] = d.data() as PassportEntry })
        passport.cloud = out
        passport.cloudLoaded = true
    }, e => { console.warn('[passport] 讀取失敗', e); passport.cloudLoaded = true })
}

/** 存一趟的護照頁；內容跟已存的一樣就不寫 */
export async function savePassportEntry(tripId: string, entry: PassportEntry, cloud: boolean): Promise<boolean> {
    const existing = cloud ? passport.cloud[tripId] : passport.local[tripId]
    if (existing && passportFingerprint(existing) === passportFingerprint(entry)) return false
    if (!cloud) {
        passport.local = { ...passport.local, [tripId]: entry }
        saveLocal()
        return true
    }
    const uid = passport.uid
    if (!uid) return false
    const { db } = await getFirebase()
    const { doc, setDoc } = await import('firebase/firestore')
    // Firestore 不收 undefined：先轉一次 JSON 拿掉
    await setDoc(doc(db, 'users', uid, 'passport', tripId), JSON.parse(JSON.stringify(entry)))
    passport.cloud = { ...passport.cloud, [tripId]: entry }
    return true
}

/** 刪除帳號時：刪掉雲端的護照（本機的留著，跟本機行程一樣） */
export async function deleteMyPassport(uid: string) {
    const { db } = await getFirebase()
    const { collection, getDocs, deleteDoc } = await import('firebase/firestore')
    const snap = await getDocs(collection(db, 'users', uid, 'passport'))
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
    passport.cloud = {}
}

/** App.vue 呼叫一次：登入狀態改變時接上雲端、目前的行程結束後自動寫護照 */
export function startPassport() {
    const auth = useAuthStore()
    const list = useTripListStore()
    const store = useTripStore()
    const recap = useActiveRecap()
    loadLocal()

    watch(() => auth.user?.uid || '', uid => {
        unsub?.()
        unsub = null
        passport.uid = uid
        passport.cloud = {}
        passport.cloudLoaded = false
        if (uid) watchCloud(uid).catch(e => console.warn('[passport]', e))
    }, { immediate: true })

    // 目前這趟要不要（可不可以）寫：結束了、不是範例、日記讀好了、雲端行程同步好了
    const ready = computed(() => {
        const id = list.activeTripId
        const meta = list.activeTrip
        if (!id || !meta) return null
        if (tripPhase(store.startDate, store.days.length, new Date()).phase !== 'after') return null
        if (list.isPristineExample(id)) return null
        if (!diary.loaded || diary.tripId !== id) return null
        if (meta.cloud && (!passport.uid || syncState.tripId !== id || syncState.status !== 'synced')) return null
        if (recap.value.empty) return null
        return { id, cloud: !!meta.cloud }
    })

    let timer: ReturnType<typeof setTimeout> | null = null
    watch(() => {
        const r = ready.value
        if (!r) return ''
        return JSON.stringify([r, recap.value, store.tripDestination, store.expenses.length])
    }, key => {
        if (timer) clearTimeout(timer)
        if (!key) return
        timer = setTimeout(() => {
            const r = ready.value
            if (!r) return
            const entry = buildPassportEntry({
                recap: recap.value, diaries: Object.values(diary.entries), myUid: diary.myId, guides: store.attractionGuides,
                destination: store.tripDestination, currencies: store.currencies, base: store.settings.currency || 'JPY',
                expenseCount: store.expenses.filter(e => e.kind !== 'settlement').length,
            })
            savePassportEntry(r.id, entry, r.cloud).catch(e => console.warn('[passport] 儲存失敗', e))
        }, 2500)
    })
}

export interface BackfillResult { saved: number; unchanged: number; notEnded: number; notOnDevice: number; failed: number }

/** 「整理過去的行程」：把這台裝置上所有結束的行程都整理進護照 */
export async function backfillPassport(): Promise<BackfillResult> {
    const list = useTripListStore()
    const res: BackfillResult = { saved: 0, unchanged: 0, notEnded: 0, notOnDevice: 0, failed: 0 }
    const now = new Date()
    for (const meta of list.trips) {
        if (meta.cloud && !passport.uid) { res.notOnDevice++; continue }
        if (list.isPristineExample(meta.id)) continue
        const raw = localStorage.getItem(getTripStorageKey(meta.id))
        if (!raw) { res.notOnDevice++; continue }
        try {
            const trip = normalizeSavedTrip(JSON.parse(raw))
            if (tripPhase(trip.startDate, trip.days.length, now).phase !== 'after') { res.notEnded++; continue }
            const diaries = await diariesOfTrip(meta.id, !!meta.cloud)
            const myUid = meta.cloud ? passport.uid : 'me'
            const currencies = trip.currencies || createDefaultCurrencies()
            const base = trip.settings.currency || 'JPY'
            const recap = buildRecap({
                title: trip.title, startDate: trip.startDate, days: trip.days, expenses: trip.expenses, currencies, base,
                categories: createDefaultCategories(), budget: trip.settings.budget, people: Math.max(1, trip.travelers.length),
                diaries, guides: trip.attractionGuides, skipped: await skippedOfTrip(meta.id, meta.cloud ? passport.uid : ''),
            })
            if (recap.empty) continue
            const entry = buildPassportEntry({
                recap, diaries, myUid, guides: trip.attractionGuides, destination: trip.settings.destination || guessDestination({ title: trip.title, days: trip.days, currency: base }), currencies, base,
                expenseCount: trip.expenses.filter(e => e.kind !== 'settlement').length, now,
            })
            if (await savePassportEntry(meta.id, entry, !!meta.cloud)) res.saved++
            else res.unchanged++
        } catch (e) {
            console.warn('[passport] 整理失敗', meta.id, e)
            res.failed++
        }
    }
    return res
}

/** 沒開著的行程的日記（整理護照和圖鑑用） */
export const diariesOfTrip = async (tripId: string, cloud: boolean) => (cloud ? cloudDiaries(tripId) : localDiaries(tripId))

function localDiaries(tripId: string): DiaryEntry[] {
    try {
        const raw = JSON.parse(localStorage.getItem(DIARY_KEY + tripId) || '{}')
        return raw && typeof raw === 'object' ? Object.values(raw) as DiaryEntry[] : []
    } catch {
        return []
    }
}

async function cloudDiaries(tripId: string): Promise<DiaryEntry[]> {
    const { db } = await getFirebase()
    const { collection, getDocs } = await import('firebase/firestore')
    const snap = await getDocs(collection(db, 'trips', tripId, 'diary'))
    return snap.docs.map(d => d.data() as DiaryEntry)
}
