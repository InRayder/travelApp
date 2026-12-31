/**
 * 一分鐘日記（T5）：每晚選 1–3 張照片、一句話、心情，今天每一站按讚或踩雷。
 *
 * 每個人每天一篇：
 *   trips/{tripId}/diary/{date}_{uid}   { date, uid, name, text, mood, ratings, photos, updatedAt }
 *   照片：Firebase Storage  trips/{tripId}/diary/{uid}/{date}-{亂數}.jpg（長邊 1600px）
 * 本機行程（沒上雲端）只有自己：存在 localStorage，照片縮成長邊 800px 的 data URL。
 */
import { reactive, watch } from 'vue'
import { getFirebase, firebaseConfig } from './firebase'
import { notifyCompanions } from './pushReminders'
import { syncState } from './cloudSync'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { useAuthStore } from '../stores/auth'
import { buildExampleDiary } from '../data/exampleDiary'

export type Rating = 'up' | 'down'

export interface DiaryPhoto {
    /** Storage 路徑（本機行程沒有） */
    path?: string
    url: string
}

export interface DiaryEntry {
    date: string
    uid: string
    name: string
    text: string
    mood: string
    /** 行程 id → 讚／雷 */
    ratings: Record<string, Rating>
    photos: DiaryPhoto[]
    updatedAt: string
}

export const MOODS = [
    { id: 'great', emoji: '😆', label: '超開心' },
    { id: 'good', emoji: '🙂', label: '不錯' },
    { id: 'calm', emoji: '😌', label: '悠閒' },
    { id: 'tired', emoji: '🥱', label: '好累' },
    { id: 'meh', emoji: '😣', label: '不太順' },
] as const

export const MAX_PHOTOS = 3
export const MAX_TEXT = 200
const LOCAL_VOTER = 'me'
const LOCAL_KEY = 'easy_trip_diary_v1:'

export const diary = reactive({
    tripId: '',
    cloud: false,
    myId: LOCAL_VOTER,
    entries: {} as Record<string, DiaryEntry>,
    /** 這個行程的日記讀好了沒（雲端要等第一次快照） */
    loaded: false,
})

export const diaryKey = (date: string, uid: string) => `${date}_${uid}`

let unsub: (() => void) | null = null

function loadLocal(tripId: string) {
    try {
        const stored = localStorage.getItem(LOCAL_KEY + tripId)
        // 範例行程第一次打開：放幾篇示範日記（之後就存在這台裝置上，可以改可以刪）
        if (stored === null && useTripListStore().isPristineExample(tripId)) {
            diary.entries = buildExampleDiary(useTripStore().days)
            saveLocal()
            return
        }
        const raw = JSON.parse(stored || '{}')
        diary.entries = raw && typeof raw === 'object' ? migrateExamplePhotos(raw) : {}
    } catch {
        diary.entries = {}
    }
}

/** 舊版範例日記的插畫（已經刪掉的 SVG）換成現在的照片，不然存在裝置上的範例日記會變破圖 */
const OLD_EXAMPLE_PHOTOS: Record<string, string | null> = {
    '/example/diary-yatai.svg': '/example/diary-yatai.jpg',
    '/example/diary-kinrinko.svg': '/example/diary-kinrinko.jpg',
    '/example/diary-kaki.svg': null,
}

export function migrateExamplePhotos(entries: Record<string, DiaryEntry>): Record<string, DiaryEntry> {
    const out: Record<string, DiaryEntry> = {}
    Object.entries(entries).forEach(([k, e]) => {
        const photos = Array.isArray(e?.photos) ? e.photos : []
        if (!photos.some(p => p?.url in OLD_EXAMPLE_PHOTOS)) { out[k] = e; return }
        out[k] = {
            ...e,
            photos: photos
                .map(p => (p?.url in OLD_EXAMPLE_PHOTOS ? (OLD_EXAMPLE_PHOTOS[p.url] ? { ...p, url: OLD_EXAMPLE_PHOTOS[p.url]! } : null) : p))
                .filter((p): p is DiaryPhoto => !!p),
        }
    })
    return out
}

function saveLocal() {
    localStorage.setItem(LOCAL_KEY + diary.tripId, JSON.stringify(diary.entries))
}

async function watchCloud(tripId: string) {
    const { db } = await getFirebase()
    const { collection, onSnapshot } = await import('firebase/firestore')
    if (diary.tripId !== tripId) return
    unsub = onSnapshot(collection(db, 'trips', tripId, 'diary'), snap => {
        const entries: Record<string, DiaryEntry> = {}
        snap.docs.forEach(d => { entries[d.id] = d.data() as DiaryEntry })
        diary.entries = entries
        diary.loaded = true
    }, e => console.warn('日記讀取失敗', e))
}

/** 切換行程或登入狀態時重新接上（App.vue 呼叫一次） */
export function startDiary() {
    const list = useTripListStore()
    const auth = useAuthStore()
    watch(
        () => [list.activeTripId, !!list.activeTrip?.cloud, auth.user?.uid || ''] as const,
        ([tripId, cloud, uid]) => {
            unsub?.()
            unsub = null
            diary.tripId = tripId
            diary.cloud = cloud && !!uid
            diary.myId = diary.cloud ? uid : LOCAL_VOTER
            diary.entries = {}
            diary.loaded = false
            if (diary.cloud) watchCloud(tripId).catch(e => console.warn(e))
            else { loadLocal(tripId); diary.loaded = true }
        },
        { immediate: true },
    )
}

/** 雲端照片要用 Firebase Storage（需要 Blaze 方案並設定 VITE_FIREBASE_STORAGE_BUCKET） */
export const storageReady = () => !!firebaseConfig.storageBucket

export function myEntry(date: string): DiaryEntry | null {
    return diary.entries[diaryKey(date, diary.myId)] || null
}

/** 這天所有人的日記（我的排第一） */
export function entriesOn(date: string): DiaryEntry[] {
    return Object.values(diary.entries)
        .filter(e => e.date === date)
        .sort((a, b) => (a.uid === diary.myId ? -1 : b.uid === diary.myId ? 1 : a.updatedAt.localeCompare(b.updatedAt)))
}

/** 連續寫了幾天（從 upTo 往前算，upTo 那天沒寫就從前一天算） */
export function streak(dates: string[], upTo: string): number {
    const mine = new Set(Object.values(diary.entries).filter(e => e.uid === diary.myId).map(e => e.date))
    const idx = dates.indexOf(upTo)
    if (idx < 0) return 0
    let i = mine.has(upTo) ? idx : idx - 1
    let n = 0
    while (i >= 0 && mine.has(dates[i])) { n++; i-- }
    return n
}

/** 日記上的名字：綁定的旅伴名字，沒有就用帳號名字 */
export function diaryName(uid: string, fallback: string): string {
    if (uid === LOCAL_VOTER) return '我'
    const m = syncState.members.find(x => x.uid === uid)
    const store = useTripStore()
    return (m?.traveler && store.travelerNames[m.traveler]) || m?.name || fallback || '旅伴'
}

const rand = () => Math.random().toString(36).slice(2, 10)

async function uploadPhoto(dataUrl: string, date: string): Promise<DiaryPhoto> {
    const { app } = await getFirebase()
    const { getStorage, ref, uploadString, getDownloadURL } = await import('firebase/storage')
    const path = `trips/${diary.tripId}/diary/${diary.myId}/${date}-${rand()}.jpg`
    const r = ref(getStorage(app), path)
    await uploadString(r, dataUrl, 'data_url', { contentType: 'image/jpeg' })
    return { path, url: await getDownloadURL(r) }
}

async function deletePhotos(paths: string[]) {
    if (!paths.length) return
    const { app } = await getFirebase()
    const { getStorage, ref, deleteObject } = await import('firebase/storage')
    await Promise.all(paths.map(p => deleteObject(ref(getStorage(app), p)).catch(e => console.warn('刪除舊照片失敗', e))))
}

export interface DiaryDraft {
    text: string
    mood: string
    ratings: Record<string, Rating>
    /** 已經存好的照片（保留的） */
    keep: DiaryPhoto[]
    /** 新選的照片（data URL，已縮圖） */
    add: string[]
}

export async function saveDiary(date: string, draft: DiaryDraft, name: string): Promise<DiaryEntry> {
    const before = myEntry(date)
    const keep = draft.keep.slice(0, MAX_PHOTOS)
    const add = draft.add.slice(0, MAX_PHOTOS - keep.length)
    let photos: DiaryPhoto[]
    if (diary.cloud) {
        if (add.length && !storageReady()) throw new Error('照片要等 Firebase Storage 設定好才能上傳（見 docs/cloud-setup.md）；先不放照片可以存')
        photos = [...keep, ...(await Promise.all(add.map(d => uploadPhoto(d, date))))]
    } else {
        photos = [...keep, ...add.map(url => ({ url }))]
    }
    const entry: DiaryEntry = {
        date,
        uid: diary.myId,
        name: name.slice(0, 40) || '我',
        text: draft.text.trim().slice(0, MAX_TEXT),
        mood: draft.mood,
        ratings: { ...draft.ratings },
        photos,
        updatedAt: new Date().toISOString(),
    }
    const key = diaryKey(date, diary.myId)
    if (diary.cloud) {
        const { db } = await getFirebase()
        const { doc, setDoc } = await import('firebase/firestore')
        const tripId = diary.tripId
        await setDoc(doc(db, 'trips', tripId, 'diary', key), entry)
        // 第一次寫才通知旅伴，之後修改不吵人
        if (!before) notifyCompanions(tripId, 'diary', key)
        const kept = new Set(keep.map(p => p.path))
        await deletePhotos((before?.photos || []).map(p => p.path || '').filter(p => p && !kept.has(p)))
    } else {
        diary.entries = { ...diary.entries, [key]: entry }
        saveLocal()
    }
    return entry
}

/** 刪除帳號時：刪掉我在別人行程裡寫的日記和照片（照片先刪，刪不掉就停，不留下找不到的照片） */
export async function eraseMyDiary(tripId: string, uid: string) {
    const { db } = await getFirebase()
    const { collection, query, where, getDocs, deleteDoc } = await import('firebase/firestore')
    const mine = (await getDocs(query(collection(db, 'trips', tripId, 'diary'), where('uid', '==', uid)))).docs
    const paths = mine.flatMap(d => ((d.data().photos || []) as DiaryPhoto[]).map(p => p.path || '')).filter(p => p.startsWith(`trips/${tripId}/diary/${uid}/`))
    await deleteMyPhotos(paths)
    await Promise.all(mine.map(d => deleteDoc(d.ref)))
}

/** 刪掉自己上傳的日記照片；已經不在的不算失敗 */
export async function deleteMyPhotos(paths: string[]) {
    if (!paths.length || !storageReady()) return
    const { app } = await getFirebase()
    const { getStorage, ref, deleteObject } = await import('firebase/storage')
    await Promise.all(paths.map(p => deleteObject(ref(getStorage(app), p)).catch(e => { if (e?.code !== 'storage/object-not-found') throw e })))
}

/** 刪除雲端行程時：把日記照片一起刪掉（擁有者可以刪每個人的） */
export async function deleteDiaryPhotosOf(tripId: string, docs: Array<{ photos?: DiaryPhoto[] }>) {
    if (!storageReady()) return
    const paths = docs.flatMap(d => (d.photos || []).map(p => p.path || '')).filter(p => p.startsWith(`trips/${tripId}/`))
    await deletePhotos(paths)
}
